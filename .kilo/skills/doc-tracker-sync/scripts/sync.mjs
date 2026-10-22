#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { detectProject } from './lib/detect.mjs';
import { buildPlan, planSummary } from './lib/plan.mjs';
import { applyPlan, closeTrackerDb, openTrackerDb, validatePlan } from './lib/db.mjs';

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const SCRIPT_ROOT = path.resolve(SCRIPT_DIR, '..');

function printHelp() {
  process.stdout.write(`Doc Tracker Sync

Usage:
  node .kilo/skills/doc-tracker-sync/scripts/sync.mjs [options]

Options:
  --project <path>       Repository to inspect. Defaults to the current directory.
  --tracker <path>       Doc-Tracker repository root. Inferred from the script location when possible.
  --db <path>            SQLite vault database. Defaults to <tracker>/data/vault.db.
  --config <path>        Optional project sync config. Defaults to <project>/.doc-tracker.json.
  --project-id <id>      Target an existing tracker project by ID.
  --name <name>          Override the detected project name.
  --slug <slug>          Override the detected project slug.
  --description <text>   Override the detected project description.
  --category <value>     active, backlog, or notes. Defaults to active.
  --dry-run              Compute and print the plan without writing to the database.
  --prune                Delete stale documents managed by doc-tracker-sync.
  --json                 Print a machine-readable result.
  --help                 Show this message.

Environment:
  DOC_TRACKER_ROOT       Doc-Tracker repository root.
  DOC_TRACKER_DB         SQLite database path.
  VAULT_DB_PATH          SQLite database path used by the tracker server.

Exit codes:
  0  applied, no-op, or successful dry run
  1  configuration, database, or validation failure
`);
}

function parseArgs(argv) {
  const args = {
    project: null,
    tracker: null,
    db: null,
    config: null,
    projectId: null,
    name: null,
    slug: null,
    description: null,
    category: null,
    dryRun: false,
    prune: false,
    json: false,
    help: false,
  };

  const takeValue = (index, flag) => {
    const value = argv[index + 1];
    if (!value || value.startsWith('--')) throw new Error(`Missing value for ${flag}.`);
    return value;
  };

  for (let index = 0; index < argv.length; index += 1) {
    const raw = argv[index];
    const equals = raw.indexOf('=');
    const flag = equals === -1 ? raw : raw.slice(0, equals);
    const inlineValue = equals === -1 ? null : raw.slice(equals + 1);
    const readValue = () => (inlineValue !== null ? inlineValue : takeValue(index++, flag));

    switch (flag) {
      case '--project':
        args.project = readValue();
        break;
      case '--tracker':
        args.tracker = readValue();
        break;
      case '--db':
        args.db = readValue();
        break;
      case '--config':
        args.config = readValue();
        break;
      case '--project-id':
        args.projectId = readValue();
        break;
      case '--name':
        args.name = readValue();
        break;
      case '--slug':
        args.slug = readValue();
        break;
      case '--description':
        args.description = readValue();
        break;
      case '--category':
        args.category = readValue();
        break;
      case '--dry-run':
        args.dryRun = true;
        break;
      case '--prune':
        args.prune = true;
        break;
      case '--json':
        args.json = true;
        break;
      case '--help':
      case '-h':
        args.help = true;
        break;
      default:
        throw new Error(`Unknown option: ${flag}`);
    }
  }

  return args;
}

function readConfig(filePath) {
  if (!filePath || !fs.existsSync(filePath)) return { config: {}, path: null };
  const text = fs.readFileSync(filePath, 'utf8');
  try {
    const parsed = JSON.parse(text);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new Error('expected a JSON object');
    }
    return { config: parsed, path: filePath };
  } catch (error) {
    throw new Error(`Invalid sync config at ${filePath}: ${error.message}`);
  }
}

function findTrackerRoot(startDirectories) {
  for (const start of startDirectories) {
    let current = path.resolve(start);
    for (;;) {
      if (
        fs.existsSync(path.join(current, 'lib', 'db', 'index.ts')) &&
        fs.existsSync(path.join(current, 'server.ts'))
      ) {
        return current;
      }
      const parent = path.dirname(current);
      if (parent === current) break;
      current = parent;
    }
  }
  return null;
}

function resolveInputPath(value, base) {
  if (!value) return null;
  return path.isAbsolute(value) ? path.normalize(value) : path.resolve(base, value);
}

function firstDefined(...values) {
  for (const value of values) {
    if (value !== undefined && value !== null && String(value).trim() !== '') return value;
  }
  return undefined;
}

function formatChange(change) {
  const marker = change.action === 'create' ? '+' : change.action === 'update' ? '~' : change.action === 'delete' ? '-' : '=';
  const suffix = change.fields && change.fields.length > 0 ? ` [${change.fields.join(', ')}]` : '';
  return `  ${marker} ${change.kind} ${change.stage ? `(${change.stage}) ` : ''}${change.name}${suffix}`;
}

function printHuman(result) {
  const lines = [];
  lines.push('Doc Tracker Sync');
  lines.push(`Project: ${result.project.name} (${result.project.slug})`);
  if (result.tracker?.dbPath) lines.push(`Tracker database: ${result.tracker.dbPath}`);
  lines.push(`Status: ${result.status}`);
  if (result.changes.length === 0) {
    lines.push('Changes: none');
  } else {
    lines.push('Changes:');
    for (const change of result.changes) lines.push(formatChange(change));
  }
  if (result.warnings.length > 0) {
    lines.push('Warnings:');
    for (const warning of result.warnings) lines.push(`  ! ${warning}`);
  }
  if (result.validation) {
    lines.push(
      `Validation: ${result.validation.ok ? 'ok' : 'failed'} (${result.validation.checks.join(', ')})`
    );
    for (const error of result.validation.errors) lines.push(`  ! ${error}`);
  }
  process.stdout.write(`${lines.join('\n')}\n`);
}

function failure(message, json) {
  if (json) {
    process.stdout.write(`${JSON.stringify({ schemaVersion: 1, status: 'error', error: message }, null, 2)}\n`);
  } else {
    process.stderr.write(`Error: ${message}\n`);
  }
  process.exitCode = 1;
}

function main() {
  let args;
  try {
    args = parseArgs(process.argv.slice(2));
  } catch (error) {
    failure(error.message, false);
    return;
  }

  if (args.help) {
    printHelp();
    return;
  }

  let db = null;
  try {
    const cwd = process.cwd();
    const projectRoot = path.resolve(args.project || cwd);
    if (!fs.existsSync(projectRoot) || !fs.statSync(projectRoot).isDirectory()) {
      throw new Error(`Project root does not exist or is not a directory: ${projectRoot}`);
    }

    const configPath = resolveInputPath(args.config, projectRoot) || path.join(projectRoot, '.doc-tracker.json');
    const { config, path: loadedConfigPath } = readConfig(configPath);

    const trackerRoot =
      resolveInputPath(args.tracker, cwd) ||
      resolveInputPath(process.env.DOC_TRACKER_ROOT, cwd) ||
      resolveInputPath(config.trackerRoot, projectRoot) ||
      findTrackerRoot([SCRIPT_ROOT, projectRoot, cwd]);

    const dbPath =
      resolveInputPath(args.db, cwd) ||
      resolveInputPath(process.env.DOC_TRACKER_DB, cwd) ||
      resolveInputPath(process.env.VAULT_DB_PATH, cwd) ||
      (config.database
        ? resolveInputPath(config.database, trackerRoot || projectRoot)
        : trackerRoot
          ? path.join(trackerRoot, 'data', 'vault.db')
          : null);

    if (!dbPath) {
      throw new Error(
        'Unable to resolve the tracker database. Pass --db, set DOC_TRACKER_DB or VAULT_DB_PATH, or pass --tracker with a Doc-Tracker repository root.'
      );
    }

    const projectConfig = config.project && typeof config.project === 'object' ? config.project : {};
    const overrides = {
      name: firstDefined(args.name, projectConfig.name),
      slug: firstDefined(args.slug, projectConfig.slug),
      description: firstDefined(args.description, projectConfig.description),
      category: firstDefined(args.category, projectConfig.category),
      version: firstDefined(projectConfig.version),
    };

    if (overrides.category && !['active', 'backlog', 'notes'].includes(String(overrides.category).toLowerCase())) {
      throw new Error('Invalid --category. Expected active, backlog, or notes.');
    }

    const detected = detectProject(projectRoot, overrides);
    db = openTrackerDb(dbPath);

    const prune = args.prune || Boolean(config.sync && config.sync.prune);
    const plan = buildPlan(db, detected, {
      dryRun: args.dryRun,
      prune,
      projectId: args.projectId,
    });

    if (args.dryRun) {
      const result = {
        schemaVersion: 1,
        status: plan.status,
        dryRun: true,
        project: {
          id: plan.project.id,
          name: plan.project.name,
          slug: plan.project.slug,
          action: plan.project.action,
          changes: plan.project.changes,
        },
        changes: plan.changes,
        stale: plan.stale,
        warnings: plan.warnings,
        fingerprint: plan.fingerprint,
        counts: planSummary(plan).counts,
        tracker: { root: trackerRoot, dbPath, configPath: loadedConfigPath },
      };
      if (args.json) process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
      else printHuman(result);
      return;
    }

    const applied = applyPlan(db, plan);
    if (applied.skipped > 0) {
      plan.warnings.push(`${applied.skipped} stale record(s) were skipped because they are not managed by doc-tracker-sync.`);
    }
    const validation = validatePlan(db, plan);
    const status = plan.changes.length === 0 ? 'noop' : 'applied';
    if (!validation.ok) process.exitCode = 1;

    const result = {
      schemaVersion: 1,
      status: validation.ok ? status : 'validation_failed',
      dryRun: false,
      project: {
        id: plan.project.id,
        name: plan.project.name,
        slug: plan.project.slug,
        action: plan.project.action,
        changes: plan.project.changes,
      },
      changes: plan.changes,
      stale: plan.stale,
      warnings: plan.warnings,
      fingerprint: plan.fingerprint,
      counts: planSummary(plan).counts,
      applied,
      validation,
      tracker: { root: trackerRoot, dbPath, configPath: loadedConfigPath },
    };

    if (args.json) process.stdout.write(`${JSON.stringify(result, null, 2)}\n`);
    else printHuman(result);
  } catch (error) {
    failure(error instanceof Error ? error.message : String(error), args?.json);
  } finally {
    if (db) closeTrackerDb(db);
  }
}

main();
