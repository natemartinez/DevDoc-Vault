'use server';

import crypto from 'crypto';
import { getDb } from '@/lib/db';
import type {
  CreateTodoInput,
  ServerActionResult,
  TodoItem,
  UpdateTodoInput,
} from '@/types/vault';

/**
 * Retrieves all standalone todos for a specific project
 */
export async function getTodosByProject(
  projectId: string
): Promise<ServerActionResult<TodoItem[]>> {
  try {
    if (!projectId) {
      return { success: false, error: 'Project ID is required' };
    }

    const db = getDb();
    const stmt = db.prepare(`
      SELECT 
        t.id,
        t.project_id,
        t.folder_id,
        t.document_id,
        t.text,
        t.completed,
        t.created_at,
        t.updated_at,
        f.name AS folder_name,
        d.title AS document_title
      FROM todos t
      LEFT JOIN folders f ON t.folder_id = f.id
      LEFT JOIN documents d ON t.document_id = d.id
      WHERE t.project_id = ?
      ORDER BY t.completed ASC, t.created_at DESC
    `);

    const rows = stmt.all(projectId) as any[];
    const items: TodoItem[] = rows.map((r) => ({
      id: r.id,
      project_id: r.project_id,
      folder_id: r.folder_id || null,
      document_id: r.document_id || null,
      document_title: r.document_title || undefined,
      folder_name: r.folder_name || undefined,
      text: r.text,
      completed: Boolean(r.completed),
      source: 'standalone',
      created_at: r.created_at,
      updated_at: r.updated_at,
    }));

    return { success: true, data: items };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to fetch project todos';
    return { success: false, error: message };
  }
}

/**
 * Creates a standalone todo assigned to a project and optionally a folder or document
 */
export async function createTodo(
  data: CreateTodoInput
): Promise<ServerActionResult<TodoItem>> {
  try {
    if (!data.project_id) {
      return { success: false, error: 'Project ID is required' };
    }
    if (!data.text?.trim()) {
      return { success: false, error: 'Todo text is required' };
    }

    const db = getDb();
    const id = crypto.randomUUID();
    const now = new Date().toISOString();

    const insertStmt = db.prepare(`
      INSERT INTO todos (id, project_id, folder_id, document_id, text, completed, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, 0, ?, ?)
    `);

    insertStmt.run(
      id,
      data.project_id,
      data.folder_id || null,
      data.document_id || null,
      data.text.trim(),
      now,
      now
    );

    // Fetch folder and doc names if linked
    let folder_name: string | undefined;
    if (data.folder_id) {
      const folder = db.prepare('SELECT name FROM folders WHERE id = ?').get(data.folder_id) as any;
      folder_name = folder?.name;
    }

    let document_title: string | undefined;
    if (data.document_id) {
      const doc = db.prepare('SELECT title FROM documents WHERE id = ?').get(data.document_id) as any;
      document_title = doc?.title;
    }

    const created: TodoItem = {
      id,
      project_id: data.project_id,
      folder_id: data.folder_id || null,
      document_id: data.document_id || null,
      document_title,
      folder_name,
      text: data.text.trim(),
      completed: false,
      source: 'standalone',
      created_at: now,
      updated_at: now,
    };

    return { success: true, data: created };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to create todo';
    return { success: false, error: message };
  }
}

/**
 * Updates a standalone todo's text, completion status, or folder association
 */
export async function updateTodo(
  data: UpdateTodoInput
): Promise<ServerActionResult<TodoItem>> {
  try {
    if (!data.id) {
      return { success: false, error: 'Todo ID is required' };
    }

    const db = getDb();
    const existing = db.prepare('SELECT * FROM todos WHERE id = ?').get(data.id) as any;
    if (!existing) {
      return { success: false, error: `Todo not found with ID: ${data.id}` };
    }

    const now = new Date().toISOString();
    const newText = data.text !== undefined ? data.text.trim() : existing.text;
    const newCompleted = data.completed !== undefined ? (data.completed ? 1 : 0) : existing.completed;
    const newFolderId = data.folder_id !== undefined ? (data.folder_id || null) : existing.folder_id;
    const newDocId = data.document_id !== undefined ? (data.document_id || null) : existing.document_id;

    db.prepare(`
      UPDATE todos
      SET text = ?, completed = ?, folder_id = ?, document_id = ?, updated_at = ?
      WHERE id = ?
    `).run(newText, newCompleted, newFolderId, newDocId, now, data.id);

    let folder_name: string | undefined;
    if (newFolderId) {
      const folder = db.prepare('SELECT name FROM folders WHERE id = ?').get(newFolderId) as any;
      folder_name = folder?.name;
    }

    let document_title: string | undefined;
    if (newDocId) {
      const doc = db.prepare('SELECT title FROM documents WHERE id = ?').get(newDocId) as any;
      document_title = doc?.title;
    }

    const updated: TodoItem = {
      id: data.id,
      project_id: existing.project_id,
      folder_id: newFolderId,
      document_id: newDocId,
      document_title,
      folder_name,
      text: newText,
      completed: Boolean(newCompleted),
      source: 'standalone',
      created_at: existing.created_at,
      updated_at: now,
    };

    return { success: true, data: updated };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to update todo';
    return { success: false, error: message };
  }
}

/**
 * Deletes a standalone todo by ID
 */
export async function deleteTodo(id: string): Promise<ServerActionResult<{ id: string }>> {
  try {
    if (!id) {
      return { success: false, error: 'Todo ID is required' };
    }

    const db = getDb();
    const existing = db.prepare('SELECT id FROM todos WHERE id = ?').get(id);
    if (!existing) {
      return { success: false, error: `Todo not found with ID: ${id}` };
    }

    db.prepare('DELETE FROM todos WHERE id = ?').run(id);
    return { success: true, data: { id } };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to delete todo';
    return { success: false, error: message };
  }
}

