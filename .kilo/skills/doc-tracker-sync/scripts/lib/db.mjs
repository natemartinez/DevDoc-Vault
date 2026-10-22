import fs from 'node:fs';
import Database from 'better-sqlite3';
import { stableStringify } from './render.mjs';

function safeParseJson(value, fallback = {}) {
  if (!value) return fallback;
  try {
    const parsed = JSON.parse(value);
    return parsed && typeof parsed === 'object' ? parsed : fallback;
  } catch {
    return fallback;
  }
}

function requireTable(db, name, requiredColumns) {
  const table = db
    .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = ?")
    .get(name);
  if (!table) {
    throw new Error(
      `Tracker database is missing the "${name}" table. Start the Doc-Tracker server once so migrations run, then retry.`
    );
  }
  const columns = new Set(
    db
      .prepare(`PRAGMA table_info(${name})`)
      .all()
      .map((column) => column.name)
  );
  const missing = requiredColumns.filter((column) => !columns.has(column));
  if (missing.length > 0) {
    throw new Error(
      `Tracker table "${name}" is missing column(s): ${missing.join(', ')}. Start the Doc-Tracker server so migrations run, then retry.`
    );
  }
}

export function openTrackerDb(dbPath) {
  if (!fs.existsSync(dbPath)) {
    throw new Error(
      `Tracker database not found at ${dbPath}. Start Doc-Tracker once (npm run dev) or pass --db with an existing vault database.`
    );
  }
  const db = new Database(dbPath);
  db.pragma('foreign_keys = ON');
  db.pragma('busy_timeout = 5000');

  requireTable(db, 'projects', ['id', 'name', 'slug', 'description', 'category', 'created_at']);
  requireTable(db, 'folders', ['id', 'project_id', 'name', 'stage', 'created_at']);
  requireTable(db, 'documents', [
    'id',
    'project_id',
    'folder_id',
    'title',
    'stage',
    'archetype',
    'frontmatter_json',
    'content_md',
    'updated_at',
  ]);

  return db;
}

export function closeTrackerDb(db) {
  try {
    db.close();
  } catch {
    return;
  }
}

export function applyPlan(db, plan) {
  const now = new Date().toISOString();
  const result = { created: 0, updated: 0, deleted: 0, skipped: 0 };

  const insertProject = db.prepare(`
    INSERT INTO projects (id, name, slug, description, category, created_at)
    VALUES (?, ?, ?, ?, ?, ?)
  `);
  const updateProject = db.prepare(`
    UPDATE projects SET name = ?, slug = ?, description = ?, category = ? WHERE id = ?
  `);
  const insertFolder = db.prepare(`
    INSERT INTO folders (id, project_id, name, stage, created_at)
    VALUES (?, ?, ?, ?, ?)
  `);
  const updateFolder = db.prepare(`
    UPDATE folders SET name = ?, stage = ? WHERE id = ?
  `);
  const insertDocument = db.prepare(`
    INSERT INTO documents (
      id, project_id, folder_id, title, stage, archetype, frontmatter_json, content_md, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  const updateDocument = db.prepare(`
    UPDATE documents
    SET project_id = ?, folder_id = ?, title = ?, stage = ?, archetype = ?,
        frontmatter_json = ?, content_md = ?, updated_at = ?
    WHERE id = ?
  `);
  const selectDocumentFrontmatter = db.prepare('SELECT frontmatter_json FROM documents WHERE id = ?');
  const deleteDocument = db.prepare('DELETE FROM documents WHERE id = ?');

  const run = db.transaction(() => {
    if (plan.project.action === 'create') {
      insertProject.run(
        plan.project.id,
        plan.project.name,
        plan.project.slug,
        plan.project.description,
        plan.project.category,
        now
      );
      result.created += 1;
    } else if (plan.project.action === 'update') {
      updateProject.run(
        plan.project.name,
        plan.project.slug,
        plan.project.description,
        plan.project.category,
        plan.project.id
      );
      result.updated += 1;
    }

    for (const folder of plan.folders) {
      if (folder.action === 'create') {
        insertFolder.run(folder.id, folder.project_id, folder.name, folder.stage, now);
        result.created += 1;
      } else if (folder.action === 'update') {
        updateFolder.run(folder.name, folder.stage, folder.id);
        result.updated += 1;
      }
    }

    for (const document of plan.documents) {
      const frontmatterJson = JSON.stringify(document.frontmatter);
      if (document.action === 'create') {
        insertDocument.run(
          document.id,
          document.project_id,
          document.folder_id,
          document.title,
          document.stage,
          document.archetype,
          frontmatterJson,
          document.content_md,
          now
        );
        result.created += 1;
      } else if (document.action === 'update') {
        updateDocument.run(
          document.project_id,
          document.folder_id,
          document.title,
          document.stage,
          document.archetype,
          frontmatterJson,
          document.content_md,
          now,
          document.id
        );
        result.updated += 1;
      }
    }

    if (plan.prune) {
      for (const stale of plan.stale) {
        const row = selectDocumentFrontmatter.get(stale.id);
        const frontmatter = safeParseJson(row?.frontmatter_json, {});
        if (frontmatter.managed_by !== 'doc-tracker-sync') {
          result.skipped += 1;
          continue;
        }
        deleteDocument.run(stale.id);
        result.deleted += 1;
      }
    }
  });

  run();
  return result;
}

export function validatePlan(db, plan) {
  const checks = [];
  const errors = [];

  const projectRow = db.prepare('SELECT * FROM projects WHERE id = ?').get(plan.project.id);
  if (!projectRow) {
    errors.push(`Project ${plan.project.id} was not found after apply.`);
  } else {
    for (const field of ['name', 'slug', 'description', 'category']) {
      if (String(projectRow[field] ?? '') !== String(plan.project[field] ?? '')) {
        errors.push(`Project field "${field}" does not match the desired value.`);
      }
    }
    checks.push('project');
  }

  for (const folder of plan.folders) {
    const row = db.prepare('SELECT * FROM folders WHERE id = ?').get(folder.id);
    if (!row) {
      errors.push(`Folder ${folder.id} (${folder.name}) was not found after apply.`);
      continue;
    }
    if (row.project_id !== folder.project_id) errors.push(`Folder ${folder.id} belongs to the wrong project.`);
    if (row.name !== folder.name) errors.push(`Folder ${folder.id} name does not match.`);
    if (row.stage !== folder.stage) errors.push(`Folder ${folder.id} stage does not match.`);
  }
  checks.push('folders');

  const desiredIds = new Set(plan.documents.map((document) => document.id));
  for (const document of plan.documents) {
    const row = db.prepare('SELECT * FROM documents WHERE id = ?').get(document.id);
    if (!row) {
      errors.push(`Document ${document.id} (${document.title}) was not found after apply.`);
      continue;
    }
    if (row.project_id !== document.project_id) errors.push(`Document ${document.id} belongs to the wrong project.`);
    if (row.folder_id !== document.folder_id) errors.push(`Document ${document.id} folder does not match.`);
    if (row.title !== document.title) errors.push(`Document ${document.id} title does not match.`);
    if (row.stage !== document.stage) errors.push(`Document ${document.id} stage does not match.`);
    if (row.archetype !== document.archetype) errors.push(`Document ${document.id} archetype does not match.`);
    if (row.content_md !== document.content_md) errors.push(`Document ${document.id} content does not match.`);
    if (stableStringify(safeParseJson(row.frontmatter_json, {})) !== stableStringify(document.frontmatter)) {
      errors.push(`Document ${document.id} frontmatter does not match.`);
    }
  }
  checks.push('documents');

  const manifest = plan.documents.find(
    (document) => document.frontmatter?.managed_by === 'doc-tracker-sync' && document.stage === 'notes'
  );
  if (manifest) {
    const row = db.prepare('SELECT frontmatter_json FROM documents WHERE id = ?').get(manifest.id);
    const frontmatter = safeParseJson(row?.frontmatter_json, {});
    if (frontmatter.sync_fingerprint !== plan.fingerprint) {
      errors.push('Sync manifest fingerprint does not match the computed fingerprint.');
    }
    checks.push('fingerprint');
  }

  const quickCheck = db.pragma('quick_check');
  const quickCheckValue = Array.isArray(quickCheck) && quickCheck.length > 0 ? quickCheck[0].quick_check : 'unknown';
  if (quickCheckValue !== 'ok') errors.push(`SQLite quick_check returned: ${quickCheckValue}`);
  checks.push('quick_check');

  const foreignKeyIssues = db.pragma('foreign_key_check');
  if (foreignKeyIssues.length > 0) {
    errors.push(`SQLite foreign_key_check reported ${foreignKeyIssues.length} issue(s).`);
  }
  checks.push('foreign_key_check');

  if (plan.prune) {
    for (const stale of plan.stale) {
      if (desiredIds.has(stale.id)) continue;
      const row = db.prepare('SELECT id FROM documents WHERE id = ?').get(stale.id);
      if (row) errors.push(`Stale document ${stale.id} is still present after prune.`);
    }
    checks.push('prune');
  }

  return {
    ok: errors.length === 0,
    checks,
    errors,
  };
}
