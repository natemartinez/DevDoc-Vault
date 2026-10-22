import { after, describe, it } from 'node:test';
import assert from 'node:assert';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import Database from 'better-sqlite3';

const workspace = process.cwd();
const scriptPath = path.join(workspace, '.kilo', 'skills', 'doc-tracker-sync', 'scripts', 'sync.mjs');
const tempRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'doc-tracker-sync-'));
const projectRoot = path.join(tempRoot, 'fixture-project');
const dbPath = path.join(tempRoot, 'vault.db');

const stages = ['architecture', 'development', 'testing', 'deployment', 'operations', 'backlog', 'notes'];

function writeFile(relativePath: string, content: string) {
  const absolute = path.join(projectRoot, relativePath);
  fs.mkdirSync(path.dirname(absolute), { recursive: true });
  fs.writeFileSync(absolute, content);
}

function createSchema() {
  const db = new Database(dbPath);
  db.exec(`
    CREATE TABLE projects (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      slug TEXT UNIQUE NOT NULL,
      description TEXT DEFAULT '',
      category TEXT DEFAULT 'active' CHECK(category IN ('active', 'backlog', 'notes')),
      created_at TEXT NOT NULL
    );

    CREATE TABLE folders (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL,
      name TEXT NOT NULL,
      stage TEXT NOT NULL DEFAULT 'architecture' CHECK(stage IN (${stages.map((stage) => `'${stage}'`).join(', ')})),
      created_at TEXT NOT NULL,
      FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE
    );

    CREATE TABLE documents (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL,
      folder_id TEXT,
      title TEXT NOT NULL,
      stage TEXT NOT NULL CHECK(stage IN (${stages.map((stage) => `'${stage}'`).join(', ')})),
      archetype TEXT NOT NULL,
      frontmatter_json TEXT NOT NULL DEFAULT '{}',
      content_md TEXT NOT NULL DEFAULT '',
      updated_at TEXT NOT NULL,
      FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE,
      FOREIGN KEY (folder_id) REFERENCES folders(id) ON DELETE SET NULL
    );
  `);
  db.close();
}

function runSync(extraArgs: string[] = []) {
  const result = spawnSync(
    process.execPath,
    [scriptPath, '--project', projectRoot, '--db', dbPath, '--json', ...extraArgs],
    {
      encoding: 'utf8',
      maxBuffer: 10 * 1024 * 1024,
      env: { ...process.env, NODE_OPTIONS: '' },
    }
  );
  assert.strictEqual(result.status, 0, result.stderr || result.stdout);
  return JSON.parse(result.stdout);
}

function readProject() {
  const db = new Database(dbPath, { readonly: true });
  const project = db.prepare('SELECT * FROM projects').get() as Record<string, unknown>;
  const documents = db.prepare('SELECT * FROM documents WHERE project_id = ?').all(project.id) as Record<string, unknown>[];
  const folders = db.prepare('SELECT * FROM folders WHERE project_id = ?').all(project.id) as Record<string, unknown>[];
  db.close();
  return { project, documents, folders };
}

function writeFixture() {
  writeFile(
    'package.json',
    JSON.stringify(
      {
        name: 'doc-tracker-fixture',
        version: '1.2.3',
        description: 'Package-level fixture description.',
        scripts: {
          dev: 'vite --port 3000',
          build: 'vite build',
          start: 'node dist/server.js',
          test: 'tsx --test tests/**/*.test.ts',
          lint: 'tsc --noEmit',
        },
        dependencies: {
          react: '^19.0.0',
          express: '^4.21.0',
          'better-sqlite3': '^13.0.0',
        },
        devDependencies: {
          typescript: '~5.8.0',
          vite: '^6.0.0',
          tsx: '^4.0.0',
        },
      },
      null,
      2
    )
  );
  writeFile(
    'metadata.json',
    JSON.stringify(
      {
        name: 'Sync Fixture',
        description: 'Fixture project for doc tracker sync tests.',
      },
      null,
      2
    )
  );
  writeFile(
    'README.md',
    `# Sync Fixture Repository

> Fixture repository used to verify deterministic synchronization.

## Architecture

Uses Express and SQLite.

## Development

Run the development server.
`
  );
  writeFile(
    'server.ts',
    `import express from 'express';

const app = express();

app.get('/api/health', (_req, res) => res.json({ status: 'ok' }));
app.post('/api/items', (_req, res) => res.json({ ok: true }));
`
  );
  writeFile(
    'src/main.ts',
    `// TODO: add retry policy for failed writes
export const value = 1;
`
  );
  writeFile(
    'tests/sample.test.ts',
    `import { describe, it } from 'node:test';

describe('fixture', () => {
  it('works', () => {});
});
`
  );
  writeFile(
    '.github/workflows/ci.yml',
    `name: CI
on: [push]
jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - run: npm ci
      - run: npm test
`
  );
  writeFile('Dockerfile', 'FROM node:24-alpine\n');
  writeFile(
    '.env.example',
    `API_TOKEN=super-secret-value
VAULT_DB_PATH=/tmp/vault.db
`
  );
  writeFile('tsconfig.json', '{"compilerOptions":{"strict":true}}\n');
}

describe('doc-tracker-sync automation', () => {
  after(() => {
    fs.rmSync(tempRoot, { recursive: true, force: true });
  });

  it('creates a project, stage folders, and evidence-backed documents', () => {
    writeFixture();
    createSchema();

    const result = runSync();
    assert.strictEqual(result.status, 'applied');
    assert.strictEqual(result.project.name, 'Sync Fixture');
    assert.strictEqual(result.project.slug, 'doc-tracker-fixture');
    assert.strictEqual(result.project.action, 'create');

    const { project, documents, folders } = readProject();
    assert.strictEqual(project.name, 'Sync Fixture');
    assert.strictEqual(project.slug, 'doc-tracker-fixture');
    assert.strictEqual(project.description, 'Fixture project for doc tracker sync tests.');
    assert.strictEqual(project.category, 'active');

    assert.strictEqual(folders.length, stages.length);
    assert.deepStrictEqual(
      folders.map((folder) => folder.stage).sort(),
      [...stages].sort()
    );

    assert.strictEqual(documents.length, stages.length);
    assert.ok(documents.every((document) => Boolean(document.folder_id)));
    assert.ok(documents.every((document) => String(document.content_md).length > 0));

    const manifest = documents.find((document) =>
      String(document.title).endsWith('Project Sync Manifest')
    ) as Record<string, unknown>;
    assert.ok(manifest);
    const frontmatter = JSON.parse(String(manifest.frontmatter_json));
    assert.strictEqual(frontmatter.managed_by, 'doc-tracker-sync');
    assert.strictEqual(frontmatter.sync_fingerprint, result.fingerprint);
    assert.ok(String(manifest.content_md).includes('doc-tracker-sync'));
    assert.ok(!String(manifest.content_md).includes('super-secret-value'));

    const development = documents.find((document) => document.stage === 'development') as Record<string, unknown>;
    assert.ok(development);
    assert.ok(String(development.content_md).includes('API_TOKEN'));
    assert.ok(!String(development.content_md).includes('super-secret-value'));
    assert.ok(documents.every((document) => !String(document.content_md).includes('super-secret-value')));
  });

  it('is idempotent on a second run', () => {
    const result = runSync();
    assert.strictEqual(result.status, 'noop');
    assert.deepStrictEqual(result.changes, []);
    assert.strictEqual(result.validation.ok, true);
  });

  it('plans changes without writing during a dry run', () => {
    fs.writeFileSync(
      path.join(projectRoot, 'metadata.json'),
      JSON.stringify(
        {
          name: 'Sync Fixture',
          description: 'Updated fixture description.',
        },
        null,
        2
      )
    );

    const dryRun = runSync(['--dry-run']);
    assert.strictEqual(dryRun.status, 'planned');
    assert.ok(dryRun.changes.length > 0);
    assert.strictEqual(dryRun.project.action, 'update');

    const unchanged = readProject();
    assert.strictEqual(unchanged.project.description, 'Fixture project for doc tracker sync tests.');
  });

  it('applies detected metadata changes and re-validates the database', () => {
    const result = runSync();
    assert.strictEqual(result.status, 'applied');
    assert.strictEqual(result.project.action, 'update');
    assert.strictEqual(result.validation.ok, true);

    const { project } = readProject();
    assert.strictEqual(project.description, 'Updated fixture description.');
  });

  it('reports stale managed documents and only deletes them with --prune', () => {
    const db = new Database(dbPath);
    const project = db.prepare('SELECT id FROM projects').get() as { id: string };
    const staleId = 'dtd_stale_fixture_document';
    db.prepare(
      `INSERT INTO documents (
        id, project_id, folder_id, title, stage, archetype, frontmatter_json, content_md, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      staleId,
      project.id,
      null,
      'Stale Managed Fixture Document',
      'notes',
      'general_note',
      JSON.stringify({
        title: 'Stale Managed Fixture Document',
        managed_by: 'doc-tracker-sync',
      }),
      '# Stale\n',
      new Date().toISOString()
    );
    db.close();

    const reported = runSync();
    assert.strictEqual(reported.stale.length, 1);
    assert.ok(reported.warnings.some((warning: string) => warning.includes('--prune')));
    assert.ok(readProject().documents.some((document) => document.id === staleId));

    const pruned = runSync(['--prune']);
    assert.strictEqual(pruned.status, 'applied');
    assert.ok(pruned.changes.some((change: Record<string, unknown>) => change.action === 'delete'));
    assert.ok(!readProject().documents.some((document) => document.id === staleId));
  });
});
