import crypto from 'node:crypto';
import { slugify } from './detect.mjs';
import {
  buildDraftDocuments,
  buildManifestDocument,
  computeFingerprint,
  entityId,
  finalizeDocument,
  folderForStage,
  stableStringify,
  stageOrder,
} from './render.mjs';

function safeParseJson(value, fallback = {}) {
  if (!value) return fallback;
  try {
    const parsed = JSON.parse(value);
    return parsed && typeof parsed === 'object' ? parsed : fallback;
  } catch {
    return fallback;
  }
}

function isManagedDocument(document) {
  const frontmatter = safeParseJson(document.frontmatter_json, {});
  return frontmatter.managed_by === 'doc-tracker-sync';
}

function documentFrontmatter(document) {
  return safeParseJson(document.frontmatter_json, {});
}

function uniqueBy(items, keyFn) {
  const map = new Map();
  for (const item of items) map.set(keyFn(item), item);
  return Array.from(map.values());
}

function resolveSlug(db, desiredSlug, projectId) {
  const base = slugify(desiredSlug);
  let slug = base;
  let suffix = 2;
  const warnings = [];
  for (;;) {
    const row = db.prepare('SELECT id FROM projects WHERE slug = ?').get(slug);
    if (!row || row.id === projectId) {
      if (slug !== base) {
        warnings.push(`Slug "${base}" is already in use; using "${slug}" instead.`);
      }
      return { slug, warnings };
    }
    slug = `${base}-${suffix}`;
    suffix += 1;
    if (suffix > 1000) {
      throw new Error(`Unable to allocate a unique slug for "${base}".`);
    }
  }
}

export function findProject(db, detected, options = {}) {
  if (options.projectId) {
    const row = db.prepare('SELECT * FROM projects WHERE id = ?').get(options.projectId);
    if (!row) throw new Error(`Project not found with ID: ${options.projectId}`);
    return row;
  }

  const candidates = db
    .prepare(
      `SELECT p.*, d.frontmatter_json AS managed_frontmatter
       FROM projects p
       JOIN documents d ON d.project_id = p.id
       WHERE d.frontmatter_json LIKE '%doc-tracker-sync%'`
    )
    .all();

  const rootMatches = uniqueBy(
    candidates.filter((candidate) => {
      const frontmatter = safeParseJson(candidate.managed_frontmatter, {});
      return frontmatter.managed_by === 'doc-tracker-sync' && frontmatter.source_root === detected.root;
    }),
    (candidate) => candidate.id
  );

  if (rootMatches.length === 1) return rootMatches[0];
  if (rootMatches.length > 1) {
    throw new Error(
      `Multiple tracked projects claim source root ${detected.root}: ${rootMatches
        .map((project) => `${project.name} (${project.id})`)
        .join(', ')}. Pass --project-id to disambiguate.`
    );
  }

  const slugRow = db.prepare('SELECT * FROM projects WHERE slug = ?').get(detected.identity.slug);
  if (slugRow) return slugRow;

  const nameRows = db
    .prepare('SELECT * FROM projects WHERE lower(name) = lower(?)')
    .all(detected.identity.name);
  if (nameRows.length === 1) return nameRows[0];
  if (nameRows.length > 1) {
    throw new Error(
      `Multiple projects match the name "${detected.identity.name}": ${nameRows
        .map((project) => `${project.slug} (${project.id})`)
        .join(', ')}. Pass --project-id to disambiguate.`
    );
  }

  return null;
}

export function readSnapshot(db, project) {
  if (!project) {
    return { project: null, folders: [], documents: [] };
  }
  const folders = db
    .prepare('SELECT * FROM folders WHERE project_id = ? ORDER BY stage ASC, name ASC')
    .all(project.id);
  const documents = db
    .prepare('SELECT * FROM documents WHERE project_id = ? ORDER BY stage ASC, title ASC')
    .all(project.id);
  return { project, folders, documents };
}

function compareProject(existing, desired) {
  if (!existing) return 'create';
  const fields = ['name', 'slug', 'description', 'category'];
  const changed = fields.filter((field) => String(existing[field] ?? '') !== String(desired[field] ?? ''));
  return changed.length > 0 ? 'update' : 'noop';
}

function projectChanges(existing, desired) {
  if (!existing) {
    return {
      name: { before: null, after: desired.name },
      slug: { before: null, after: desired.slug },
      description: { before: null, after: desired.description },
      category: { before: null, after: desired.category },
    };
  }
  const changes = {};
  for (const field of ['name', 'slug', 'description', 'category']) {
    if (String(existing[field] ?? '') !== String(desired[field] ?? '')) {
      changes[field] = { before: existing[field] ?? '', after: desired[field] ?? '' };
    }
  }
  return changes;
}

function compareFolder(existing, desired, reused) {
  if (!existing) return 'create';
  if (reused) return 'noop';
  const changed =
    existing.project_id !== desired.project_id ||
    existing.name !== desired.name ||
    existing.stage !== desired.stage;
  return changed ? 'update' : 'noop';
}

function findManagedDocumentByTitle(documents, title, stage) {
  return documents.find(
    (document) =>
      document.title === title &&
      document.stage === stage &&
      isManagedDocument(document)
  );
}

function resolveDocument(db, project, snapshot, document) {
  const deterministicId = entityId('dtd', project.id, `${document.stage}:${document.key}`);
  const byId = snapshot.documents.find((candidate) => candidate.id === deterministicId) || null;
  if (byId) return { existing: byId, id: byId.id, deterministicId };
  const byTitle = findManagedDocumentByTitle(snapshot.documents, document.title, document.stage) || null;
  if (byTitle) return { existing: byTitle, id: byTitle.id, deterministicId };
  return { existing: null, id: deterministicId, deterministicId };
}

function compareDocument(existing, desired) {
  if (!existing) return { action: 'create', fields: ['all'] };
  const fields = [];
  if (existing.project_id !== desired.project_id) fields.push('project_id');
  if (existing.folder_id !== desired.folder_id) fields.push('folder_id');
  if (existing.title !== desired.title) fields.push('title');
  if (existing.stage !== desired.stage) fields.push('stage');
  if (existing.archetype !== desired.archetype) fields.push('archetype');
  if (stableStringify(documentFrontmatter(existing)) !== stableStringify(desired.frontmatter)) {
    fields.push('frontmatter');
  }
  if (existing.content_md !== desired.content_md) fields.push('content');
  return { action: fields.length > 0 ? 'update' : 'noop', fields };
}

function documentHash(document) {
  if (!document) return null;
  return crypto.createHash('sha256').update(document.content_md || '').digest('hex').slice(0, 16);
}

export function buildPlan(db, detected, options = {}) {
  const warnings = [];
  const existingProject = findProject(db, detected, options);
  const snapshot = readSnapshot(db, existingProject);
  const projectId = existingProject ? existingProject.id : crypto.randomUUID();
  const slugResolution = resolveSlug(db, detected.identity.slug, projectId);
  warnings.push(...slugResolution.warnings);

  const category = String(detected.identity.category || 'active').toLowerCase();
  if (!['active', 'backlog', 'notes'].includes(category)) {
    throw new Error(`Invalid project category "${category}". Expected active, backlog, or notes.`);
  }

  const project = {
    id: projectId,
    name: detected.identity.name,
    slug: slugResolution.slug,
    description: detected.identity.description || '',
    category,
    created_at: existingProject?.created_at || null,
  };

  const drafts = buildDraftDocuments(detected, project);
  const usedStages = new Set([...drafts.map((draft) => draft.stage), 'notes']);
  const folders = [];
  const folderByStage = new Map();

  for (const stage of stageOrder()) {
    if (!usedStages.has(stage)) continue;
    const desired = folderForStage(detected, project, stage);
    const byId = snapshot.folders.find((folder) => folder.id === desired.id) || null;
    if (byId && byId.project_id !== project.id) {
      throw new Error(`Folder ID collision: ${desired.id} already belongs to project ${byId.project_id}.`);
    }
    const byName =
      snapshot.folders.find((folder) => folder.name === desired.name && folder.stage === desired.stage) || null;
    const existing = byId || byName;
    const reused = Boolean(!byId && byName);
    const action = compareFolder(existing, desired, reused);
    const resolved = existing
      ? {
          ...existing,
          desired_name: desired.name,
          desired_stage: desired.stage,
        }
      : {
          ...desired,
          created_at: null,
        };
    if (reused) warnings.push(`Reusing existing folder "${desired.name}" (${stage}) for managed documents.`);
    folderByStage.set(stage, resolved);
    folders.push({
      action,
      id: resolved.id,
      project_id: project.id,
      name: desired.name,
      stage: desired.stage,
      desired_name: desired.name,
      desired_stage: desired.stage,
      reused,
      existing: existing || null,
    });
  }

  const finalizedDrafts = drafts.map((draft) => {
    const folder = folderByStage.get(draft.stage);
    const finalized = finalizeDocument(detected, project, draft);
    return {
      ...finalized,
      project_id: project.id,
      folder_id: folder.id,
    };
  });

  const fingerprint = computeFingerprint(project, folders, finalizedDrafts);

  for (const document of finalizedDrafts) {
    const resolved = resolveDocument(db, project, snapshot, document);
    document.id = resolved.id;
    document.deterministic_id = resolved.deterministicId;
  }

  const manifestDraft = buildManifestDocument(detected, project, folders, finalizedDrafts, fingerprint);
  const manifestFolder = folderByStage.get('notes');
  const manifestResolved = resolveDocument(db, project, snapshot, manifestDraft);
  const manifest = {
    ...manifestDraft,
    id: manifestResolved.id,
    deterministic_id: manifestResolved.deterministicId,
    project_id: project.id,
    folder_id: manifestFolder.id,
  };

  const desiredDocuments = [...finalizedDrafts, manifest];
  const documents = desiredDocuments.map((document) => {
    const existing = snapshot.documents.find((candidate) => candidate.id === document.id) || null;
    const comparison = compareDocument(existing, document);
    return {
      action: comparison.action,
      fields: comparison.fields,
      id: document.id,
      deterministic_id: document.deterministic_id,
      project_id: document.project_id,
      folder_id: document.folder_id,
      title: document.title,
      stage: document.stage,
      archetype: document.archetype,
      frontmatter: document.frontmatter,
      content_md: document.content_md,
      before_hash: documentHash(existing),
      after_hash: documentHash(document),
      existing: existing || null,
    };
  });

  const desiredIds = new Set(documents.map((document) => document.id));
  const stale = snapshot.documents
    .filter((document) => isManagedDocument(document) && !desiredIds.has(document.id))
    .map((document) => ({
      id: document.id,
      title: document.title,
      stage: document.stage,
    }));

  if (stale.length > 0 && !options.prune) {
    warnings.push(
      `${stale.length} managed document(s) are no longer produced by the detector. Pass --prune to delete them.`
    );
  }

  const projectAction = compareProject(existingProject, project);
  const changes = [
    ...(projectAction === 'noop' ? [] : [{ kind: 'project', action: projectAction, id: project.id, name: project.name }]),
    ...folders
      .filter((folder) => folder.action !== 'noop')
      .map((folder) => ({
        kind: 'folder',
        action: folder.action,
        id: folder.id,
        name: folder.desired_name,
        stage: folder.desired_stage,
      })),
    ...documents
      .filter((document) => document.action !== 'noop')
      .map((document) => ({
        kind: 'document',
        action: document.action,
        id: document.id,
        name: document.title,
        stage: document.stage,
        fields: document.fields,
      })),
    ...(options.prune
      ? stale.map((document) => ({
          kind: 'document',
          action: 'delete',
          id: document.id,
          name: document.title,
          stage: document.stage,
        }))
      : []),
  ];

  return {
    schemaVersion: 1,
    status: changes.length === 0 ? 'noop' : options.dryRun ? 'planned' : 'planned',
    fingerprint,
    project: {
      id: project.id,
      name: project.name,
      slug: project.slug,
      description: project.description,
      category: project.category,
      action: projectAction,
      changes: projectChanges(existingProject, project),
      existing: existingProject || null,
    },
    folders,
    documents,
    stale,
    changes,
    warnings,
    prune: Boolean(options.prune),
    dryRun: Boolean(options.dryRun),
  };
}

export function planSummary(plan) {
  const counts = {
    project: 0,
    folder: 0,
    document: 0,
  };
  for (const change of plan.changes) {
    if (change.action === 'noop') continue;
    if (change.kind in counts) counts[change.kind] += 1;
  }
  return {
    status: plan.status,
    project: plan.project.name,
    slug: plan.project.slug,
    counts,
    warnings: plan.warnings.length,
    stale: plan.stale.length,
    fingerprint: plan.fingerprint,
  };
}
