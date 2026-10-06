import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { getDb } from '@/lib/db';
import type {
  Attachment,
  Document,
  DocumentWithParsedFrontmatter,
  Folder,
  Project,
  ServerActionResult,
} from '@/types/vault';
import { extractFrontmatter } from './documents';

export interface VaultExportData {
  vaultVersion: string;
  exportedAt: string;
  sourceDevice: string;
  projects: Project[];
  folders?: Folder[];
  documents: DocumentWithParsedFrontmatter[];
  attachments: (Attachment & { data_base64?: string })[];
}

export interface SyncPushPayload {
  projects?: Project[];
  folders?: Folder[];
  documents?: Document[];
  attachments?: (Attachment & { data_base64?: string })[];
}

export interface SyncPullResult {
  lastSyncTimestamp: string;
  projects: Project[];
  folders: Folder[];
  documents: DocumentWithParsedFrontmatter[];
}

export interface ImportResult {
  projectsImported: number;
  documentsImported: number;
  attachmentsImported: number;
}

/**
 * Exports all projects, documents, and attachments (encoded in base64) from SQLite
 */
export async function exportFullVault(sourceDevice: string = 'PC'): Promise<VaultExportData> {
  const db = getDb();

  const projects = db.prepare('SELECT * FROM projects ORDER BY name ASC').all() as Project[];
  const folders = db.prepare('SELECT * FROM folders ORDER BY name ASC').all() as Folder[];
  const rawDocs = db.prepare('SELECT * FROM documents ORDER BY updated_at DESC').all() as Document[];
  const rawAttachments = db.prepare('SELECT * FROM attachments').all() as Attachment[];

  const documents: DocumentWithParsedFrontmatter[] = rawDocs.map((doc) => {
    const { frontmatter } = extractFrontmatter(doc.content_md);
    return {
      ...doc,
      frontmatter,
    };
  });

  const publicAssetsDir = path.join(process.cwd(), 'public', 'vault_assets');
  const attachmentsWithData = rawAttachments.map((att) => {
    let base64Data: string | undefined;
    try {
      const assetFileName = path.basename(att.file_path);
      const diskPath = path.join(publicAssetsDir, assetFileName);
      if (fs.existsSync(diskPath)) {
        const buffer = fs.readFileSync(diskPath);
        base64Data = buffer.toString('base64');
      }
    } catch {
      // Ignored if missing on disk
    }

    return {
      ...att,
      data_base64: base64Data,
    };
  });

  return {
    vaultVersion: '1.0',
    exportedAt: new Date().toISOString(),
    sourceDevice,
    projects,
    folders,
    documents,
    attachments: attachmentsWithData,
  };
}

/**
 * Imports and merges a vault bundle into the SQLite database.
 * Uses last-write-wins based on updated_at for documents.
 */
export async function importVaultBundle(
  vaultData: VaultExportData
): Promise<ServerActionResult<ImportResult>> {
  try {
    if (!vaultData || !Array.isArray(vaultData.projects) || !Array.isArray(vaultData.documents)) {
      return { success: false, error: 'Invalid vault bundle format' };
    }

    const db = getDb();
    const publicAssetsDir = path.join(process.cwd(), 'public', 'vault_assets');
    if (!fs.existsSync(publicAssetsDir)) {
      fs.mkdirSync(publicAssetsDir, { recursive: true });
    }

    let projectsImported = 0;
    let documentsImported = 0;
    let attachmentsImported = 0;

    db.transaction(() => {
      // 1. Merge Projects
      const checkProjectStmt = db.prepare('SELECT id FROM projects WHERE id = ?');
      const insertProjectStmt = db.prepare(
        'INSERT INTO projects (id, name, slug, description, category, created_at) VALUES (?, ?, ?, ?, ?, ?)'
      );
      const updateProjectStmt = db.prepare(
        'UPDATE projects SET name = ?, slug = ?, description = ?, category = ? WHERE id = ?'
      );

      for (const proj of vaultData.projects) {
        if (!proj.id || !proj.name) continue;
        const exists = checkProjectStmt.get(proj.id);
        const desc = proj.description || '';
        const cat = proj.category || 'active';
        if (exists) {
          updateProjectStmt.run(proj.name, proj.slug, desc, cat, proj.id);
        } else {
          insertProjectStmt.run(proj.id, proj.name, proj.slug, desc, cat, proj.created_at || new Date().toISOString());
        }
        projectsImported++;
      }

      // 1b. Merge Folders
      if (Array.isArray(vaultData.folders)) {
        const checkFolderStmt = db.prepare('SELECT id FROM folders WHERE id = ?');
        const insertFolderStmt = db.prepare(
          'INSERT INTO folders (id, project_id, name, created_at) VALUES (?, ?, ?, ?)'
        );
        const updateFolderStmt = db.prepare(
          'UPDATE folders SET name = ? WHERE id = ?'
        );

        for (const folder of vaultData.folders) {
          if (!folder.id || !folder.project_id || !folder.name) continue;
          const exists = checkFolderStmt.get(folder.id);
          if (exists) {
            updateFolderStmt.run(folder.name, folder.id);
          } else {
            insertFolderStmt.run(
              folder.id,
              folder.project_id,
              folder.name,
              folder.created_at || new Date().toISOString()
            );
          }
        }
      }

      // 2. Merge Documents with updated_at conflict resolution
      const checkDocStmt = db.prepare('SELECT id, updated_at FROM documents WHERE id = ?');
      const insertDocStmt = db.prepare(`
        INSERT INTO documents (id, project_id, folder_id, title, stage, archetype, frontmatter_json, content_md, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `);
      const updateDocStmt = db.prepare(`
        UPDATE documents
        SET project_id = ?, folder_id = ?, title = ?, stage = ?, archetype = ?, frontmatter_json = ?, content_md = ?, updated_at = ?
        WHERE id = ?
      `);

      for (const doc of vaultData.documents) {
        if (!doc.id || !doc.project_id || !doc.title) continue;

        const existing = checkDocStmt.get(doc.id) as { id: string; updated_at: string } | undefined;
        const incomingUpdatedAt = doc.updated_at || new Date().toISOString();
        const incomingFolderId = doc.folder_id || null;

        if (existing) {
          // Compare timestamps: incoming wins if equal or newer
          const existingTime = new Date(existing.updated_at).getTime();
          const incomingTime = new Date(incomingUpdatedAt).getTime();
          if (incomingTime >= existingTime) {
            updateDocStmt.run(
              doc.project_id,
              incomingFolderId,
              doc.title,
              doc.stage,
              doc.archetype,
              doc.frontmatter_json || '{}',
              doc.content_md || '',
              incomingUpdatedAt,
              doc.id
            );
            documentsImported++;
          }
        } else {
          insertDocStmt.run(
            doc.id,
            doc.project_id,
            incomingFolderId,
            doc.title,
            doc.stage,
            doc.archetype,
            doc.frontmatter_json || '{}',
            doc.content_md || '',
            incomingUpdatedAt
          );
          documentsImported++;
        }
      }

      // 3. Merge Attachments
      const checkAttStmt = db.prepare('SELECT id FROM attachments WHERE id = ?');
      const insertAttStmt = db.prepare(`
        INSERT INTO attachments (id, document_id, filename, file_path, mime_type, byte_size, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `);

      if (Array.isArray(vaultData.attachments)) {
        for (const att of vaultData.attachments) {
          if (!att.id || !att.filename) continue;

          // Write file to disk if base64 provided
          if (att.data_base64) {
            try {
              const buffer = Buffer.from(att.data_base64, 'base64');
              const filename = path.basename(att.file_path || att.filename);
              const targetPath = path.join(publicAssetsDir, filename);
              fs.writeFileSync(targetPath, buffer);
            } catch (err) {
              console.error(`Failed to write attachment ${att.filename} during import:`, err);
            }
          }

          const existing = checkAttStmt.get(att.id);
          if (!existing) {
            insertAttStmt.run(
              att.id,
              att.document_id || null,
              att.filename,
              att.file_path,
              att.mime_type,
              att.byte_size,
              att.created_at || new Date().toISOString()
            );
            attachmentsImported++;
          }
        }
      }
    })();

    return {
      success: true,
      data: {
        projectsImported,
        documentsImported,
        attachmentsImported,
      },
    };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Import failed';
    return { success: false, error: message };
  }
}

/**
 * Sync push: Accepts batch of documents, projects, and attachments from mobile client
 */
export async function processSyncPush(payload: SyncPushPayload): Promise<ServerActionResult<ImportResult>> {
  return importVaultBundle({
    vaultVersion: '1.0',
    exportedAt: new Date().toISOString(),
    sourceDevice: 'Mobile Client (Push)',
    projects: payload.projects || [],
    folders: payload.folders || [],
    documents: (payload.documents || []).map((d) => ({
      ...d,
      frontmatter: extractFrontmatter(d.content_md).frontmatter,
    })),
    attachments: payload.attachments || [],
  });
}

/**
 * Sync pull: Returns projects and documents updated after `sinceTimestamp`
 */
export async function getSyncPull(sinceTimestamp?: string): Promise<ServerActionResult<SyncPullResult>> {
  try {
    const db = getDb();
    let documents: DocumentWithParsedFrontmatter[];

    if (sinceTimestamp) {
      const docs = db
        .prepare('SELECT * FROM documents WHERE updated_at > ? ORDER BY updated_at DESC')
        .all(sinceTimestamp) as Document[];
      documents = docs.map((doc) => ({
        ...doc,
        frontmatter: extractFrontmatter(doc.content_md).frontmatter,
      }));
    } else {
      const docs = db.prepare('SELECT * FROM documents ORDER BY updated_at DESC').all() as Document[];
      documents = docs.map((doc) => ({
        ...doc,
        frontmatter: extractFrontmatter(doc.content_md).frontmatter,
      }));
    }

    const projects = db.prepare('SELECT * FROM projects ORDER BY name ASC').all() as Project[];
    const folders = db.prepare('SELECT * FROM folders ORDER BY name ASC').all() as Folder[];

    return {
      success: true,
      data: {
        lastSyncTimestamp: new Date().toISOString(),
        projects,
        folders,
        documents,
      },
    };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Sync pull failed';
    return { success: false, error: message };
  }
}
