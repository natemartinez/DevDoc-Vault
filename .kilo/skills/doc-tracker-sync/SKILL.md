---
name: doc-tracker-sync
description: Detect the active repository's identity, stack, commands, tests, CI, packaging, configuration surface, and structure, then idempotently synchronize the local Doc-Tracker SQLite vault with matching project metadata, lifecycle folders, and evidence-backed documents.
triggers:
  - "sync doc tracker"
  - "sync doc-tracker with this project"
  - "align doc tracker with the current project"
  - "update doc tracker project metadata"
  - "auto-apply project metadata to doc tracker"
---

# Doc Tracker Project Synchronizer

Synchronize a repository into the Doc-Tracker vault. The skill detects project parameters from local evidence, computes the desired tracker state, classifies every difference, applies only the necessary writes, and validates the database before reporting success.

This skill is for **project metadata and documentation structure**. It does not read chat logs, invent features, or modify source code. Use `doc-tracker-automation` for conversation-driven code changes.

## Non-Negotiable Guardrails

- Use only evidence found in the target repository. Never invent a feature, metric, incident, or architecture decision.
- Never read `.env` values. Only key names from `.env.example`, `.env.sample`, `.env.template`, or `.env.dist` may be used.
- Never delete the project, folders, attachments, todos, or user-authored documents.
- Never run with `--prune` unless the user explicitly asks to remove stale generated documents.
- Never print secrets, tokens, private keys, or full environment values.
- Write only to the Doc-Tracker SQLite database. Do not modify the target project's files.
- Use the script instead of hand-editing SQLite rows.
- If a project match is ambiguous, stop and request `--project-id`. Do not guess.

## Inputs and Resolution Order

### Target project

The default target is the current working directory. Use `--project <path>` for another repository.

Project identity is resolved in this order:

1. Explicit CLI override (`--name`, `--slug`, `--description`, `--category`).
2. `.doc-tracker.json` `project` block in the target repository.
3. `metadata.json`.
4. `capacitor.config.json`.
5. `README.md` title and introduction.
6. `package.json` name and description.
7. Repository directory name.

### Tracker database

Resolve the tracker in this order:

1. `--db <path>`.
2. `DOC_TRACKER_DB`.
3. `VAULT_DB_PATH`.
4. `.doc-tracker.json` `database`, relative to the tracker root.
5. `<tracker-root>/data/vault.db`.

The tracker root is resolved from `--tracker`, `DOC_TRACKER_ROOT`, `.doc-tracker.json` `trackerRoot`, or by walking up from the skill location and project root until a directory containing `lib/db/index.ts` and `server.ts` is found.

The database must already contain the `projects`, `folders`, and `documents` tables. If it does not, start Doc-Tracker once (`npm run dev`) so its idempotent migrations run, then retry.

### Optional project config

Create `<project>/.doc-tracker.json` only when defaults are insufficient:

```json
{
  "trackerRoot": "../Doc-Tracker",
  "database": "data/vault.db",
  "project": {
    "name": "My Project",
    "slug": "my-project",
    "description": "Short project description.",
    "category": "active"
  },
  "sync": {
    "prune": false
  }
}
```

Explicit CLI flags win over this file. `sync.prune` is still treated as destructive and requires a direct user request before use.

## Change Detection Logic

The script performs a deterministic, read-before-write reconciliation:

1. **Detect source attributes**
   - Read `package.json`, `metadata.json`, `capacitor.config.json`, `README.md`, `.env.example`, `tsconfig.json`, Python manifests, and directory structure.
   - Detect git branch, short commit, commit date, and sanitized remote URL.
   - Detect languages, frameworks, database, platforms, tooling, test frameworks, routes, CI workflows, packaging files, commands, source roots, test files, and TODO/FIXME markers.
   - Ignore `node_modules`, `.git`, `.kilo`, `dist`, `build`, `coverage`, `data`, `vendor`, caches, and lockfiles.

2. **Resolve tracker identity**
   - Prefer an existing project whose managed sync manifest has the same canonical `source_root`.
   - Otherwise match by desired slug.
   - Otherwise match by exact project name.
   - If more than one project matches, abort with an ambiguity error.

3. **Build the desired state**
   - Project row: name, slug, description, category.
   - One lifecycle folder per generated document stage.
   - Generated documents with deterministic IDs, managed frontmatter, and Markdown bodies.
   - A sync manifest in `notes` containing the source fingerprint and applied mapping.

4. **Diff the current state**
   - Project: compare `name`, `slug`, `description`, and `category`.
   - Folders: compare ownership, name, and stage. Reuse an existing same-name/same-stage folder when possible.
   - Documents: compare project, folder, title, stage, archetype, canonical frontmatter JSON, and exact Markdown content.
   - Stale records: managed documents whose deterministic keys are no longer produced.
   - Slug conflicts: allocate a numeric suffix and emit a warning instead of failing the sync.

5. **Fingerprint and idempotency**
   - Fingerprint payload: project identity, folder names/stages, and generated document content.
   - The fingerprint excludes database IDs, absolute source paths, wall-clock timestamps, and the manifest itself.
   - No wall-clock timestamp is written during a no-op run.
   - Re-running an unchanged project must produce `noop` with zero changes.

6. **Apply in one transaction**
   - Insert or update the project, then folders, then documents.
   - Set `updated_at` only for records that actually change.
   - Prune only when `--prune` is explicit, and re-check `managed_by: doc-tracker-sync` before deleting.

7. **Validate**
   - Re-read every desired record and compare fields and content.
   - Confirm the manifest fingerprint matches the computed fingerprint.
   - Run `PRAGMA quick_check` and `PRAGMA foreign_key_check`.
   - If validation fails, exit non-zero and report the exact errors. Do not claim success.

## Project Attribute Mapping

| Detected source | Tracker destination |
| --- | --- |
| `metadata.json:name`, `capacitor.config.json:appName`, `README.md` H1, `package.json:name`, repository directory | `projects.name` |
| Explicit `--slug`, non-generic `package.json:name`, repository directory | `projects.slug` |
| Explicit `--description`, metadata description, package description, README introduction | `projects.description` |
| Explicit `--category`, defaults to `active` | `projects.category` |
| Existing `created_at` | Preserved on update; set to the current time on create |
| Language, framework, database, platform, and tooling detection | Document tags and stack tables |
| `package.json` scripts, Makefile targets | Development, Deployment, and Operations documents |
| `tests/**`, test command, test framework | Testing document |
| `.github/workflows/*` run commands | Testing and Deployment documents |
| `Dockerfile*`, Compose files, Capacitor config, APK scripts | Deployment document |
| `.env.example` key names | Development and Operations documents; values are never stored |
| HTTP route declarations in server, route, controller, or API files | Development and Operations documents |
| Top-level directories and source roots | Architecture document |
| `TODO`, `FIXME`, `HACK` source comments | Backlog document |
| Git branch, commit, commit date, sanitized remote | Sync manifest frontmatter |
| Computed SHA-256 fingerprint | Sync manifest frontmatter and body |

## Structural Mapping

All generated records are tagged with `managed_by: doc-tracker-sync`. Folder IDs use the `dtf_` prefix and document IDs use the `dtd_` prefix, both derived deterministically from the tracker project ID.

| Stage | Folder | Generated document | Archetype | Created when |
| --- | --- | --- | --- | --- |
| `architecture` | `Architecture` | `<Project> - Architecture Snapshot` | `system_topology` | Always |
| `development` | `Development` | `<Project> - Development Surface` | `module_spec` | Always |
| `testing` | `Testing` | `<Project> - Verification and Test Coverage` | `test_strategy` | Test command, test files, or CI detected |
| `deployment` | `Deployment` | `<Project> - Build and Deployment Configuration` | `release_runbook` | Build/start scripts, packaging, CI, or platform targets detected |
| `operations` | `Operations` | `<Project> - Runtime and Operations` | `oncall_guide` | Routes, start command, env keys, data directory, or database detected |
| `backlog` | `Backlog` | `<Project> - Repository Backlog Scan` | `backlog_item` | TODO, FIXME, or HACK markers detected |
| `notes` | `Notes` | `<Project> - Project Sync Manifest` | `general_note` | Always |

Generated frontmatter includes:

```yaml
title: "..."
status: "approved"
tags: ["auto-sync", "<stage>", "..."]
managed_by: "doc-tracker-sync"
sync_schema: 1
sync_project_slug: "..."
sync_source: "repository"
sync_key: "..."
```

The manifest additionally stores `sync_fingerprint`, `source_root`, `source_branch`, `source_commit`, `source_commit_date`, and `source_remote`.

## Execution Workflow

Run from the target project root. Node.js 22 or newer is required, and the tracker repository must have `better-sqlite3` installed.

### 1. Preview

```bash
node .kilo/skills/doc-tracker-sync/scripts/sync.mjs --dry-run --json
```

Review `project.action`, `changes`, `stale`, `warnings`, and `fingerprint`. A dry run performs no writes.

### 2. Apply

```bash
node .kilo/skills/doc-tracker-sync/scripts/sync.mjs
```

Use explicit overrides only when detection is wrong or the user requests a specific identity:

```bash
node .kilo/skills/doc-tracker-sync/scripts/sync.mjs \
  --name "Project Name" \
  --slug "project-name" \
  --description "Verified description."
```

### 3. Target another repository or tracker

```bash
node /path/to/Doc-Tracker/.kilo/skills/doc-tracker-sync/scripts/sync.mjs \
  --project /path/to/target-repo \
  --tracker /path/to/Doc-Tracker
```

### 4. Disambiguate

If more than one tracker project matches the source root or name:

```bash
node .kilo/skills/doc-tracker-sync/scripts/sync.mjs --project-id <tracker-project-id>
```

### 5. Verify idempotency

```bash
node .kilo/skills/doc-tracker-sync/scripts/sync.mjs --dry-run --json
```

Expected result for an unchanged repository: `"status": "noop"` and `"changes": []`.

### 6. Prune stale generated documents

Only when the user explicitly asks:

```bash
node .kilo/skills/doc-tracker-sync/scripts/sync.mjs --prune
```

Pruning removes only documents whose frontmatter says `managed_by: doc-tracker-sync` and whose keys are no longer produced.

## CLI Reference

| Option | Purpose |
| --- | --- |
| `--project <path>` | Repository to inspect |
| `--tracker <path>` | Doc-Tracker repository root |
| `--db <path>` | SQLite vault database |
| `--config <path>` | Project sync config file |
| `--project-id <id>` | Target an existing tracker project |
| `--name <name>` | Override detected project name |
| `--slug <slug>` | Override detected project slug |
| `--description <text>` | Override detected project description |
| `--category <value>` | `active`, `backlog`, or `notes` |
| `--dry-run` | Plan without writing |
| `--prune` | Delete stale managed documents |
| `--json` | Machine-readable output |
| `--help` | Usage |

Exit code `0` means applied, no-op, or a successful dry run. Exit code `1` means configuration, database, ambiguity, or validation failure.

## Failure Handling

- **Database missing or un-migrated:** start Doc-Tracker once, then retry. Do not create tables manually.
- **`better-sqlite3` unavailable:** install dependencies in the tracker root with `npm install`.
- **Slug collision:** the script suffixes the slug and warns. If the user requires the exact slug, resolve the conflict manually before retrying.
- **Ambiguous project match:** pass `--project-id`; never choose a project by guessing.
- **Validation failure:** stop, show the validation errors, and do not report the sync as successful.
- **Server running:** writes are safe with WAL mode and `busy_timeout`; do not stop the server solely for this skill.

## Execution Summary

Report this exact structure after a successful run:

- **[x] Active Project Detected**: `[name]` (`[slug]`) at `[path]`
- **[x] Tracker Target**: `[database path]`
- **[x] Change Classification**: `[N]` create, `[N]` update, `[N]` no-op, `[N]` stale
- **[x] Records Modified**:
  - `[record type]`: `[name]` (`[action]`)
- **[x] Architectural Impact**: A 1-2 sentence summary of the project record, lifecycle folders, and generated documents that were aligned.
- **[x] Validation**: `quick_check`, foreign-key, content, and fingerprint checks all passed.
