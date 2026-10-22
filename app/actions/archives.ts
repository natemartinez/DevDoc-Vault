'use server';

import crypto from 'crypto';
import { getDb } from '@/lib/db';
import type {
  ArchiveRecord,
  CreateArchiveInput,
  ServerActionResult,
} from '@/types/vault';

function mapArchiveRow(row: any): ArchiveRecord {
  return {
    id: row.id,
    project_id: row.project_id,
    document_id: row.document_id || null,
    folder_id: row.folder_id || null,
    section_title: row.section_title || undefined,
    scope: row.scope,
    target_id: row.target_id,
    text: row.text || undefined,
    archived_at: row.archived_at,
  };
}

/**
 * Retrieves every archived task and checklist for a project.
 */
export async function getArchivesByProject(
  projectId: string
): Promise<ServerActionResult<ArchiveRecord[]>> {
  try {
    if (!projectId) {
      return { success: false, error: 'Project ID is required' };
    }

    const db = getDb();
    const rows = db
      .prepare(
        `SELECT id, project_id, document_id, folder_id, section_title, scope, target_id, text, archived_at
         FROM archives
         WHERE project_id = ?
         ORDER BY archived_at DESC`
      )
      .all(projectId) as any[];

    return { success: true, data: rows.map(mapArchiveRow) };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to fetch archives';
    return { success: false, error: message };
  }
}

/**
 * Creates (or refreshes) a single archive record.
 */
export async function createArchive(
  data: CreateArchiveInput
): Promise<ServerActionResult<ArchiveRecord>> {
  try {
    if (!data.project_id) {
      return { success: false, error: 'Project ID is required' };
    }
    if (!data.target_id?.trim()) {
      return { success: false, error: 'Archive target is required' };
    }

    const db = getDb();
    const now = new Date().toISOString();
    const id = crypto.randomUUID();

    db.prepare(
      `INSERT INTO archives
         (id, project_id, document_id, folder_id, section_title, scope, target_id, text, archived_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(project_id, scope, target_id) DO UPDATE SET
         document_id = excluded.document_id,
         folder_id = excluded.folder_id,
         section_title = excluded.section_title,
         text = excluded.text,
         archived_at = excluded.archived_at`
    ).run(
      id,
      data.project_id,
      data.document_id || null,
      data.folder_id || null,
      data.section_title || null,
      data.scope,
      data.target_id.trim(),
      data.text || null,
      now
    );

    const row = db
      .prepare(
        `SELECT id, project_id, document_id, folder_id, section_title, scope, target_id, text, archived_at
         FROM archives
         WHERE project_id = ? AND scope = ? AND target_id = ?`
      )
      .get(data.project_id, data.scope, data.target_id.trim()) as any;

    return { success: true, data: mapArchiveRow(row) };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to archive item';
    return { success: false, error: message };
  }
}

/**
 * Creates archive records in one transaction (used by "Archive done").
 */
export async function createArchives(
  items: CreateArchiveInput[]
): Promise<ServerActionResult<ArchiveRecord[]>> {
  try {
    if (!Array.isArray(items) || items.length === 0) {
      return { success: true, data: [] };
    }
    if (items.some((item) => !item.project_id || !item.target_id?.trim())) {
      return { success: false, error: 'Every archive requires a project and target' };
    }

    const db = getDb();
    const now = new Date().toISOString();

    const insert = db.prepare(
      `INSERT INTO archives
         (id, project_id, document_id, folder_id, section_title, scope, target_id, text, archived_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT(project_id, scope, target_id) DO UPDATE SET
         document_id = excluded.document_id,
         folder_id = excluded.folder_id,
         section_title = excluded.section_title,
         text = excluded.text,
         archived_at = excluded.archived_at`
    );

    const select = db.prepare(
      `SELECT id, project_id, document_id, folder_id, section_title, scope, target_id, text, archived_at
       FROM archives
       WHERE project_id = ? AND scope = ? AND target_id = ?`
    );

    const records: ArchiveRecord[] = [];
    db.transaction(() => {
      for (const item of items) {
        insert.run(
          crypto.randomUUID(),
          item.project_id,
          item.document_id || null,
          item.folder_id || null,
          item.section_title || null,
          item.scope,
          item.target_id.trim(),
          item.text || null,
          now
        );
        const row = select.get(item.project_id, item.scope, item.target_id.trim()) as any;
        if (row) records.push(mapArchiveRow(row));
      }
    })();

    return { success: true, data: records };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to archive items';
    return { success: false, error: message };
  }
}

/**
 * Removes an archive record, restoring the task or checklist to the active board.
 */
export async function deleteArchive(
  id: string
): Promise<ServerActionResult<{ id: string }>> {
  try {
    if (!id) {
      return { success: false, error: 'Archive ID is required' };
    }

    const db = getDb();
    const existing = db.prepare('SELECT id FROM archives WHERE id = ?').get(id);
    if (!existing) {
      return { success: false, error: `Archive not found with ID: ${id}` };
    }

    db.prepare('DELETE FROM archives WHERE id = ?').run(id);
    return { success: true, data: { id } };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to restore archive';
    return { success: false, error: message };
  }
}
