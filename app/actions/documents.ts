'use server';

import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { getDb } from '@/lib/db';
import type {
  Archetype,
  CreateProjectInput,
  Folder,
  CreateFolderInput,
  Document,
  DocumentFrontmatter,
  DocumentWithParsedFrontmatter,
  LifecycleStage,
  Project,
  ProjectCategory,
  ServerActionResult,
  UpsertDocumentInput,
} from '@/types/vault';

/**
 * Generates a URL-friendly slug from a project or document title
 */
export function slugify(text: string): string {
  return text
    .toString()
    .toLowerCase()
    .trim()
    .replace(/\s+/g, '-')
    .replace(/[^\w-]+/g, '')
    .replace(/--+/g, '-')
    .replace(/^-+/, '')
    .replace(/-+$/, '') || 'untitled';
}

/**
 * Lightweight, robust frontmatter parser for extracting YAML blocks from Markdown
 */
export function extractFrontmatter(markdown: string): {
  frontmatter: DocumentFrontmatter;
  rawYaml: string;
  body: string;
} {
  const frontmatterRegex = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/;
  const match = markdown.match(frontmatterRegex);

  if (!match) {
    return { frontmatter: {}, rawYaml: '', body: markdown };
  }

  const rawYaml = match[1];
  const body = markdown.slice(match[0].length);
  const frontmatter: DocumentFrontmatter = {};

  let currentKey = '';
  let inArray = false;

  const lines = rawYaml.split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;

    // Handle YAML array items
    if (trimmed.startsWith('- ') && inArray && currentKey) {
      const itemVal = trimmed.substring(2).trim().replace(/^['"](.*)['"]$/, '$1');
      if (!Array.isArray(frontmatter[currentKey])) {
        frontmatter[currentKey] = [];
      }
      (frontmatter[currentKey] as string[]).push(itemVal);
      continue;
    }

    // Handle key: value or key:
    const colonIdx = trimmed.indexOf(':');
    if (colonIdx !== -1) {
      const key = trimmed.slice(0, colonIdx).trim();
      const valStr = trimmed.slice(colonIdx + 1).trim();

      currentKey = key;

      if (!valStr) {
        // Multi-line list or nested block starting next
        inArray = true;
        frontmatter[key] = [];
      } else if (valStr.startsWith('[') && valStr.endsWith(']')) {
        // Inline array: [a, b, c]
        const items = valStr
          .slice(1, -1)
          .split(',')
          .map((s) => s.trim().replace(/^['"](.*)['"]$/, '$1'))
          .filter(Boolean);
        frontmatter[key] = items;
        inArray = false;
      } else {
        inArray = false;
        // Strip quotes
        const unquoted = valStr.replace(/^['"](.*)['"]$/, '$1');
        if (unquoted === 'true') {
          frontmatter[key] = true;
        } else if (unquoted === 'false') {
          frontmatter[key] = false;
        } else if (!Number.isNaN(Number(unquoted)) && unquoted !== '') {
          frontmatter[key] = Number(unquoted);
        } else {
          frontmatter[key] = unquoted;
        }
      }
    }
  }

  return { frontmatter, rawYaml, body };
}

/**
 * Helper to ensure document rows have parsed frontmatter
 */
export function formatDocumentRecord(doc: Document): DocumentWithParsedFrontmatter {
  let parsed: DocumentFrontmatter = {};
  try {
    parsed = JSON.parse(doc.frontmatter_json || '{}');
  } catch {
    parsed = {};
  }

  return {
    ...doc,
    frontmatter: parsed,
  };
}

/**
 * 1. createProject
 * Creates a new project workspace.
 */
export async function createProject(
  data: CreateProjectInput
): Promise<ServerActionResult<Project>> {
  try {
    if (!data.name || data.name.trim() === '') {
      return { success: false, error: 'Project name is required' };
    }

    const db = getDb();
    const id = crypto.randomUUID();
    const baseSlug = slugify(data.slug || data.name);
    const createdAt = new Date().toISOString();

    // Ensure slug uniqueness
    let slug = baseSlug;
    let counter = 1;
    const checkSlugStmt = db.prepare('SELECT id FROM projects WHERE slug = ?');

    while (checkSlugStmt.get(slug)) {
      slug = `${baseSlug}-${counter++}`;
    }

    const category: ProjectCategory = data.category || 'active';
    const insertStmt = db.prepare(`
      INSERT INTO projects (id, name, slug, description, category, created_at)
      VALUES (?, ?, ?, ?, ?, ?)
    `);

    const desc = data.description?.trim() || '';
    insertStmt.run(id, data.name.trim(), slug, desc, category, createdAt);

    const project: Project = {
      id,
      name: data.name.trim(),
      slug,
      description: desc,
      category,
      created_at: createdAt,
    };

    return { success: true, data: project };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to create project';
    return { success: false, error: message };
  }
}

/**
 * 2. getProjects
 * Retrieves all registered projects sorted by creation date descending.
 */
export async function getProjects(): Promise<ServerActionResult<Project[]>> {
  try {
    const db = getDb();
    const stmt = db.prepare('SELECT id, name, slug, description, category, created_at FROM projects ORDER BY created_at DESC');
    const rows = stmt.all() as Project[];

    return { success: true, data: rows };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to fetch projects';
    return { success: false, error: message };
  }
}

/**
 * 2a. renameProject
 * Renames a project and updates its slug, description, and category safely.
 */
export async function renameProject(
  id: string,
  name: string,
  description?: string,
  category?: ProjectCategory
): Promise<ServerActionResult<Project>> {
  try {
    if (!id) {
      return { success: false, error: 'Project ID is required' };
    }
    const trimmedName = name ? name.trim() : '';
    if (!trimmedName) {
      return { success: false, error: 'Project name is required' };
    }

    const db = getDb();
    const existing = db.prepare('SELECT id, name, slug, description, category, created_at FROM projects WHERE id = ?').get(id) as Project | undefined;
    if (!existing) {
      return { success: false, error: `Project not found with ID: ${id}` };
    }

    const baseSlug = slugify(trimmedName);
    let slug = baseSlug;
    let counter = 1;
    const checkSlugStmt = db.prepare('SELECT id FROM projects WHERE slug = ? AND id != ?');
    while (checkSlugStmt.get(slug, id)) {
      slug = `${baseSlug}-${counter++}`;
    }

    const finalDesc = description !== undefined ? description.trim() : (existing.description || '');
    const finalCategory: ProjectCategory = category || existing.category || 'active';

    const updateStmt = db.prepare(`
      UPDATE projects
      SET name = ?, slug = ?, description = ?, category = ?
      WHERE id = ?
    `);
    updateStmt.run(trimmedName, slug, finalDesc, finalCategory, id);

    const updated: Project = {
      ...existing,
      name: trimmedName,
      slug,
      description: finalDesc,
      category: finalCategory,
    };

    return { success: true, data: updated };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to rename project';
    return { success: false, error: message };
  }
}

/**
 * Folder Actions
 */
export async function createFolder(
  projectOrData: string | CreateFolderInput,
  maybeName?: string,
  maybeStage?: LifecycleStage
): Promise<ServerActionResult<Folder>> {
  try {
    const projectId = typeof projectOrData === 'object' ? projectOrData.project_id : projectOrData;
    const name = typeof projectOrData === 'object' ? projectOrData.name : maybeName;
    const stage =
      (typeof projectOrData === 'object' ? projectOrData.stage : maybeStage) || 'architecture';

    if (!projectId) {
      return { success: false, error: 'Project ID is required' };
    }
    const trimmed = name ? name.trim() : '';
    if (!trimmed) {
      return { success: false, error: 'Folder name is required' };
    }

    const db = getDb();
    const id = crypto.randomUUID();
    const createdAt = new Date().toISOString();

    const insertStmt = db.prepare(`
      INSERT INTO folders (id, project_id, name, stage, created_at)
      VALUES (?, ?, ?, ?, ?)
    `);
    insertStmt.run(id, projectId, trimmed, stage, createdAt);

    const folder: Folder = {
      id,
      project_id: projectId,
      name: trimmed,
      stage,
      created_at: createdAt,
    };
    return { success: true, data: folder };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to create folder';
    return { success: false, error: message };
  }
}

export async function getFoldersByProject(
  projectId: string
): Promise<ServerActionResult<Folder[]>> {
  try {
    if (!projectId) {
      return { success: false, error: 'Project ID is required' };
    }

    const db = getDb();
    const stmt = db.prepare('SELECT id, project_id, name, stage, created_at FROM folders WHERE project_id = ? ORDER BY stage ASC, name ASC');
    const rows = stmt.all(projectId) as Folder[];

    return { success: true, data: rows };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to fetch folders';
    return { success: false, error: message };
  }
}

export async function renameFolder(
  id: string,
  name: string,
  stage?: LifecycleStage
): Promise<ServerActionResult<Folder>> {
  try {
    if (!id) {
      return { success: false, error: 'Folder ID is required' };
    }
    const trimmed = name ? name.trim() : '';
    if (!trimmed) {
      return { success: false, error: 'Folder name is required' };
    }

    const db = getDb();
    const existing = db.prepare('SELECT id, project_id, name, stage, created_at FROM folders WHERE id = ?').get(id) as Folder | undefined;
    if (!existing) {
      return { success: false, error: `Folder not found with ID: ${id}` };
    }

    const nextStage = stage || existing.stage || 'architecture';
    db.prepare('UPDATE folders SET name = ?, stage = ? WHERE id = ?').run(trimmed, nextStage, id);

    return {
      success: true,
      data: {
        ...existing,
        name: trimmed,
        stage: nextStage,
      },
    };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to rename folder';
    return { success: false, error: message };
  }
}

export async function deleteFolder(
  id: string
): Promise<ServerActionResult<{ id: string; deleted: boolean }>> {
  try {
    if (!id) {
      return { success: false, error: 'Folder ID is required' };
    }

    const db = getDb();
    const existing = db.prepare('SELECT id FROM folders WHERE id = ?').get(id);
    if (!existing) {
      return { success: false, error: `Folder not found with ID: ${id}` };
    }

    db.transaction(() => {
      // Unlink documents from this folder so they are not deleted
      db.prepare('UPDATE documents SET folder_id = NULL WHERE folder_id = ?').run(id);
      db.prepare('DELETE FROM folders WHERE id = ?').run(id);
    })();

    return { success: true, data: { id, deleted: true } };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to delete folder';
    return { success: false, error: message };
  }
}

/**
 * 2b. deleteProject
 * Deletes a project and all associated documents and attachment files.
 */
export async function deleteProject(
  id: string
): Promise<ServerActionResult<{ id: string; deleted: boolean }>> {
  try {
    if (!id) {
      return { success: false, error: 'Project ID is required' };
    }

    const db = getDb();
    const existing = db.prepare('SELECT id FROM projects WHERE id = ?').get(id);
    if (!existing) {
      return { success: false, error: `Project not found with ID: ${id}` };
    }

    // Cascade deletion of documents and attachments
    db.transaction(() => {
      const docRows = db.prepare('SELECT id FROM documents WHERE project_id = ?').all(id) as { id: string }[];
      for (const row of docRows) {
        const attachRows = db.prepare('SELECT file_path FROM attachments WHERE document_id = ?').all(row.id) as { file_path: string }[];
        for (const att of attachRows) {
          if (att.file_path && att.file_path.startsWith('/vault_assets/')) {
            const filename = path.basename(att.file_path);
            const filePath = path.join(process.cwd(), 'public', 'vault_assets', filename);
            if (fs.existsSync(filePath)) {
              try {
                fs.unlinkSync(filePath);
              } catch {
                // Ignore file unlink failure
              }
            }
          }
        }
        db.prepare('DELETE FROM attachments WHERE document_id = ?').run(row.id);
      }

      db.prepare('DELETE FROM documents WHERE project_id = ?').run(id);
      db.prepare('DELETE FROM folders WHERE project_id = ?').run(id);
      db.prepare('DELETE FROM projects WHERE id = ?').run(id);
    })();

    return { success: true, data: { id, deleted: true } };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to delete project';
    return { success: false, error: message };
  }
}

/**
 * 3. getDocumentsByProject
 * Retrieves documents for a given project, optionally filtered by lifecycle stage, tag, or search query.
 */
export async function getDocumentsByProject(
  projectId: string,
  stage?: LifecycleStage,
  tag?: string,
  search?: string
): Promise<ServerActionResult<DocumentWithParsedFrontmatter[]>> {
  try {
    if (!projectId) {
      return { success: false, error: 'Project ID is required' };
    }

    const db = getDb();
    let query = `
      SELECT id, project_id, folder_id, title, stage, archetype, frontmatter_json, content_md, updated_at
      FROM documents
      WHERE project_id = ?
    `;
    const params: (string | number)[] = [projectId];

    if (stage) {
      query += ` AND stage = ?`;
      params.push(stage);
    }

    if (tag) {
      const cleanTag = tag.trim().toLowerCase();
      // Matches tag in JSON array, e.g. "tags":["foo"] or "tags": ["foo", "bar"]
      query += ` AND (
        lower(frontmatter_json) LIKE ?
        OR lower(content_md) LIKE ?
      )`;
      params.push(`%"${cleanTag}"%`, `%${cleanTag}%`);
    }

    if (search && search.trim()) {
      const q = `%${search.trim().toLowerCase()}%`;
      query += ` AND (
        lower(title) LIKE ?
        OR lower(content_md) LIKE ?
        OR lower(archetype) LIKE ?
        OR lower(frontmatter_json) LIKE ?
      )`;
      params.push(q, q, q, q);
    }

    query += ` ORDER BY updated_at DESC`;

    const stmt = db.prepare(query);
    const rows = stmt.all(...params) as Document[];

    const formatted = rows.map(formatDocumentRecord);
    return { success: true, data: formatted };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to fetch documents';
    return { success: false, error: message };
  }
}

/**
 * Retrieves all unique tags across documents in a project along with their frequency counts
 */
export async function getProjectTags(
  projectId: string
): Promise<ServerActionResult<{ tag: string; count: number }[]>> {
  try {
    if (!projectId) {
      return { success: false, error: 'Project ID is required' };
    }

    const db = getDb();
    const stmt = db.prepare('SELECT frontmatter_json FROM documents WHERE project_id = ?');
    const rows = stmt.all(projectId) as { frontmatter_json: string }[];

    const counts: Record<string, number> = {};
    for (const row of rows) {
      try {
        const parsed = JSON.parse(row.frontmatter_json || '{}');
        if (Array.isArray(parsed.tags)) {
          for (const t of parsed.tags) {
            const clean = String(t).trim().toLowerCase();
            if (clean) {
              counts[clean] = (counts[clean] || 0) + 1;
            }
          }
        }
      } catch {
        // Ignore unparseable JSON
      }
    }

    const result = Object.entries(counts)
      .map(([tag, count]) => ({ tag, count }))
      .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag));

    return { success: true, data: result };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to retrieve project tags';
    return { success: false, error: message };
  }
}

/**
 * 4. getDocumentById
 * Retrieves a single document by its ID along with parsed frontmatter and attachments.
 */
export async function getDocumentById(
  id: string
): Promise<ServerActionResult<DocumentWithParsedFrontmatter>> {
  try {
    if (!id) {
      return { success: false, error: 'Document ID is required' };
    }

    const db = getDb();
    const docStmt = db.prepare(`
      SELECT id, project_id, folder_id, title, stage, archetype, frontmatter_json, content_md, updated_at
      FROM documents
      WHERE id = ?
    `);

    const doc = docStmt.get(id) as Document | undefined;
    if (!doc) {
      return { success: false, error: `Document not found with ID: ${id}` };
    }

    const attachStmt = db.prepare(`
      SELECT id, document_id, filename, file_path, mime_type, byte_size, created_at
      FROM attachments
      WHERE document_id = ?
      ORDER BY created_at DESC
    `);
    const attachments = attachStmt.all(id) as any[];

    const formatted = formatDocumentRecord(doc);
    formatted.attachments = attachments;

    return { success: true, data: formatted };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to retrieve document';
    return { success: false, error: message };
  }
}

/**
 * 5. upsertDocument
 * Inserts or updates a document, handling frontmatter extraction and JSON serialization.
 */
export async function upsertDocument(
  data: UpsertDocumentInput
): Promise<ServerActionResult<DocumentWithParsedFrontmatter>> {
  try {
    if (!data.project_id) {
      return { success: false, error: 'project_id is required' };
    }
    if (!data.title && !data.content_md) {
      return { success: false, error: 'Document title or content is required' };
    }

    const db = getDb();

    // Verify project exists
    const projStmt = db.prepare('SELECT id FROM projects WHERE id = ?');
    if (!projStmt.get(data.project_id)) {
      return { success: false, error: `Project not found with ID: ${data.project_id}` };
    }

    // Extract frontmatter from markdown content if present
    const content = data.content_md || '';
    const { frontmatter: extractedFrontmatter } = extractFrontmatter(content);

    // Merge extracted frontmatter with explicitly passed frontmatter
    let explicitFrontmatter: DocumentFrontmatter = {};
    if (data.frontmatter) {
      explicitFrontmatter = data.frontmatter;
    } else if (data.frontmatter_json) {
      try {
        explicitFrontmatter = JSON.parse(data.frontmatter_json);
      } catch {
        explicitFrontmatter = {};
      }
    }

    const mergedFrontmatter: DocumentFrontmatter = {
      ...extractedFrontmatter,
      ...explicitFrontmatter,
    };

    // Determine final title
    const finalTitle =
      data.title?.trim() ||
      (typeof mergedFrontmatter.title === 'string' ? mergedFrontmatter.title : '') ||
      'Untitled Document';

    // Determine archetype fallback based on stage if unspecified
    const defaultArchetypeForStage: Record<LifecycleStage, Archetype> = {
      architecture: 'adr',
      development: 'api_contract',
      testing: 'test_strategy',
      deployment: 'release_runbook',
      operations: 'incident_playbook',
      backlog: 'backlog_item',
      notes: 'general_note',
    };

    const finalArchetype = data.archetype || defaultArchetypeForStage[data.stage] || 'general_spec';
    const serializedFrontmatter = JSON.stringify(mergedFrontmatter);
    const updatedAt = new Date().toISOString();

    const docId = data.id || crypto.randomUUID();

    // Check if document already exists
    const existing = db.prepare('SELECT id, folder_id FROM documents WHERE id = ?').get(docId) as { id: string; folder_id: string | null } | undefined;

    const finalFolderId = data.folder_id !== undefined ? data.folder_id : (existing ? existing.folder_id : null);

    if (existing) {
      const updateStmt = db.prepare(`
        UPDATE documents
        SET project_id = ?,
            folder_id = ?,
            title = ?,
            stage = ?,
            archetype = ?,
            frontmatter_json = ?,
            content_md = ?,
            updated_at = ?
        WHERE id = ?
      `);

      updateStmt.run(
        data.project_id,
        finalFolderId,
        finalTitle,
        data.stage,
        finalArchetype,
        serializedFrontmatter,
        content,
        updatedAt,
        docId
      );
    } else {
      const insertStmt = db.prepare(`
        INSERT INTO documents (
          id, project_id, folder_id, title, stage, archetype, frontmatter_json, content_md, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);

      insertStmt.run(
        docId,
        data.project_id,
        finalFolderId,
        finalTitle,
        data.stage,
        finalArchetype,
        serializedFrontmatter,
        content,
        updatedAt
      );
    }

    const savedDoc: Document = {
      id: docId,
      project_id: data.project_id,
      folder_id: finalFolderId,
      title: finalTitle,
      stage: data.stage,
      archetype: finalArchetype,
      frontmatter_json: serializedFrontmatter,
      content_md: content,
      updated_at: updatedAt,
    };

    return {
      success: true,
      data: {
        ...savedDoc,
        frontmatter: mergedFrontmatter,
      },
    };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to save document';
    return { success: false, error: message };
  }
}

/**
 * 6. deleteDocument
 * Deletes a document by ID and cascades through SQLite foreign key rules.
 */
export async function deleteDocument(
  id: string
): Promise<ServerActionResult<{ id: string; deleted: boolean }>> {
  try {
    if (!id) {
      return { success: false, error: 'Document ID is required' };
    }

    const db = getDb();
    const stmt = db.prepare('DELETE FROM documents WHERE id = ?');
    const info = stmt.run(id);

    if (info.changes === 0) {
      return { success: false, error: `Document not found with ID: ${id}` };
    }

    return {
      success: true,
      data: { id, deleted: true },
    };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to delete document';
    return { success: false, error: message };
  }
}
