import type {
  CreateFolderInput,
  CreateProjectInput,
  DocumentWithParsedFrontmatter,
  Folder,
  LifecycleStage,
  Project,
  ProjectCategory,
  ServerActionResult,
  UploadAttachmentResult,
  UpsertDocumentInput,
  TodoItem,
  CreateTodoInput,
  UpdateTodoInput,
  ArchiveRecord,
  CreateArchiveInput,
} from '@/types/vault';
import {
  getLocalProjects,
  createLocalProject,
  renameLocalProject,
  saveLocalProject,
  deleteLocalProject,
  syncServerProjectsToLocal,
  syncServerFoldersToLocal,
  syncServerDocumentsToLocal,
  getLocalFolders,
  createLocalFolder,
  renameLocalFolder,
  deleteLocalFolder,
  getLocalDocuments,
  getLocalDocument,
  saveLocalDocument,
  deleteLocalDocument,
  getLocalTodos,
  getLocalTodo,
  createLocalTodo,
  saveLocalTodo,
  deleteLocalTodo,
  getLocalArchives,
  createLocalArchive,
  saveLocalArchive,
  deleteLocalArchive,
} from './storage';

const SERVER_URL_KEY = 'vault_server_url';
const STORAGE_MODE_KEY = 'vault_storage_mode';

/**
 * Gets configured PC server URL (e.g. "http://10.10.2.63:3000" or empty string for same origin)
 */
export function getServerBaseUrl(): string {
  if (typeof window === 'undefined') return '';
  return (localStorage.getItem(SERVER_URL_KEY) || '').replace(/\/$/, '');
}

/**
 * Updates the PC server URL in localStorage
 */
export function setServerBaseUrl(url: string): void {
  if (typeof window === 'undefined') return;
  const clean = url.trim().replace(/\/$/, '');
  if (!clean) {
    localStorage.removeItem(SERVER_URL_KEY);
  } else {
    localStorage.setItem(SERVER_URL_KEY, clean);
  }
}

/**
 * Returns whether current mode is 'server' (connected to PC backend) or 'local' (offline IndexedDB)
 */
export function getStorageMode(): 'server' | 'local' {
  if (typeof window === 'undefined') return 'server';
  const saved = localStorage.getItem(STORAGE_MODE_KEY);
  if (saved === 'local' || saved === 'server') return saved;
  // If running inside Capacitor (native mobile app) without a configured server, default to 'local'
  if (window.location.protocol === 'capacitor:' || window.location.protocol === 'file:') {
    return 'local';
  }
  return 'server';
}

/**
 * Sets current storage mode ('server' or 'local')
 */
export function setStorageMode(mode: 'server' | 'local'): void {
  if (typeof window === 'undefined') return;
  localStorage.setItem(STORAGE_MODE_KEY, mode);
}

/**
 * Helper to build full URL with configured server base
 */
function apiUrl(endpoint: string): string {
  const base = getServerBaseUrl();
  return base ? `${base}${endpoint}` : endpoint;
}

/**
 * Ping a server URL to verify reachability
 */
export async function testServerConnection(url: string): Promise<boolean> {
  try {
    const clean = url.trim().replace(/\/$/, '');
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 3000);
    const res = await fetch(`${clean}/api/health`, { signal: controller.signal });
    clearTimeout(timeout);
    if (!res.ok) return false;
    const json = await res.json();
    return json.status === 'ok';
  } catch {
    return false;
  }
}

/**
 * Fetch LAN and local network information from the server
 */
export async function fetchNetworkInfo(): Promise<{
  port: number;
  primaryIp: string;
  allIps: string[];
  urls: { local: string; network: string };
} | null> {
  try {
    const res = await fetch(apiUrl('/api/network-info'));
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

// ==========================================
// Project APIs
// ==========================================

export async function fetchProjects(): Promise<Project[]> {
  if (getStorageMode() === 'local') {
    return getLocalProjects();
  }

  try {
    const res = await fetch(apiUrl('/api/projects'));
    if (!res.ok) {
      throw new Error(`Server returned HTTP ${res.status}`);
    }
    const json: ServerActionResult<Project[]> = await res.json();
    if (!json.success || !json.data) {
      throw new Error(json.error || 'Failed to fetch projects');
    }
    const serverProjects = json.data;

    // Synchronize server projects into local IndexedDB so local mirror is never stale
    syncServerProjectsToLocal(serverProjects).catch((syncErr) => {
      console.warn('Background sync of server projects to local failed:', syncErr);
    });

    return serverProjects;
  } catch (err) {
    // If server unreachable, gracefully fallback to local
    console.warn('Server fetchProjects failed, falling back to local storage:', err);
    return getLocalProjects();
  }
}

export async function createProjectApi(data: CreateProjectInput): Promise<Project> {
  let project: Project;

  if (getStorageMode() === 'local') {
    project = await createLocalProject(data.name, data.description, data.category);
  } else {
    try {
      const res = await fetch(apiUrl('/api/projects'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      if (!res.ok) {
        throw new Error(`Server returned HTTP ${res.status}`);
      }
      const json: ServerActionResult<Project> = await res.json();
      if (!json.success || !json.data) {
        throw new Error(json.error || 'Failed to create project');
      }
      project = json.data;
    } catch (err) {
      console.warn('Server createProject failed, falling back to local storage:', err);
      project = await createLocalProject(data.name, data.description, data.category);
    }
  }

  // Ensure mirrored to local IndexedDB
  try {
    await saveLocalProject(project);
  } catch (err) {
    console.warn('Failed to mirror project to local storage:', err);
  }

  return project;
}

export async function renameProjectApi(
  id: string,
  name: string,
  description?: string,
  category?: ProjectCategory
): Promise<Project> {
  let project: Project;

  if (getStorageMode() === 'local') {
    project = await renameLocalProject(id, name, description, category);
  } else {
    try {
      const res = await fetch(apiUrl(`/api/projects/${encodeURIComponent(id)}`), {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, description, category }),
      });
      if (!res.ok) {
        throw new Error(`Server returned HTTP ${res.status}`);
      }
      const json: ServerActionResult<Project> = await res.json();
      if (!json.success || !json.data) {
        throw new Error(json.error || 'Failed to rename project');
      }
      project = json.data;
    } catch (err) {
      console.warn('Server renameProject failed, falling back to local storage:', err);
      project = await renameLocalProject(id, name, description, category);
    }
  }

  // Ensure mirrored to local IndexedDB
  try {
    await saveLocalProject(project);
  } catch (err) {
    console.warn('Failed to mirror renamed project to local storage:', err);
  }

  return project;
}

export async function deleteProjectApi(id: string): Promise<void> {
  // 1. Always delete from local IndexedDB first
  try {
    await deleteLocalProject(id);
  } catch (err) {
    console.warn('Failed to delete project from local IndexedDB:', err);
  }

  // 2. If in server mode, delete from server and THROW if server fails!
  if (getStorageMode() !== 'local') {
    const res = await fetch(apiUrl(`/api/projects/${encodeURIComponent(id)}`), {
      method: 'DELETE',
    });
    if (!res.ok) {
      let errorMsg = `Server error ${res.status}`;
      try {
        const json = await res.json();
        if (json.error) errorMsg = json.error;
      } catch {
        // ignore
      }
      throw new Error(errorMsg);
    }
    const json: ServerActionResult<{ id: string; deleted: boolean }> = await res.json();
    if (!json.success) {
      throw new Error(json.error || 'Failed to delete project from server');
    }
  }
}

// ==========================================
// Folder APIs
// ==========================================

export async function fetchFolders(projectId: string): Promise<Folder[]> {
  if (getStorageMode() === 'local') {
    return getLocalFolders(projectId);
  }

  try {
    const res = await fetch(apiUrl(`/api/projects/${encodeURIComponent(projectId)}/folders`));
    if (!res.ok) {
      throw new Error(`Server returned HTTP ${res.status}`);
    }
    const json: ServerActionResult<Folder[]> = await res.json();
    if (!json.success || !json.data) {
      throw new Error(json.error || 'Failed to fetch folders');
    }
    const folders = json.data;

    syncServerFoldersToLocal(projectId, folders).catch((err) => {
      console.warn('Background sync of server folders failed:', err);
    });

    return folders;
  } catch (err) {
    console.warn('Server fetchFolders failed, falling back to local storage:', err);
    return getLocalFolders(projectId);
  }
}

export async function createFolderApi(data: CreateFolderInput): Promise<Folder> {
  if (getStorageMode() === 'local') {
    return createLocalFolder(data.project_id, data.name, data.stage);
  }

  try {
    const res = await fetch(apiUrl(`/api/projects/${encodeURIComponent(data.project_id)}/folders`), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: data.name, stage: data.stage }),
    });
    if (!res.ok) {
      throw new Error(`Server returned HTTP ${res.status}`);
    }
    const json: ServerActionResult<Folder> = await res.json();
    if (!json.success || !json.data) {
      throw new Error(json.error || 'Failed to create folder');
    }
    return json.data;
  } catch {
    return createLocalFolder(data.project_id, data.name, data.stage);
  }
}

export async function renameFolderApi(
  id: string,
  name: string,
  stage?: LifecycleStage
): Promise<Folder> {
  if (getStorageMode() === 'local') {
    return renameLocalFolder(id, name, stage);
  }

  try {
    const res = await fetch(apiUrl(`/api/folders/${encodeURIComponent(id)}`), {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, stage }),
    });
    if (!res.ok) {
      throw new Error(`Server returned HTTP ${res.status}`);
    }
    const json: ServerActionResult<Folder> = await res.json();
    if (!json.success || !json.data) {
      throw new Error(json.error || 'Failed to rename folder');
    }
    return json.data;
  } catch (err) {
    console.warn('Server renameFolder failed, falling back to local storage:', err);
    return renameLocalFolder(id, name, stage);
  }
}

export async function deleteFolderApi(id: string): Promise<void> {
  // Always delete locally first
  try {
    await deleteLocalFolder(id);
  } catch (err) {
    console.warn('Failed to delete folder from local IndexedDB:', err);
  }

  if (getStorageMode() !== 'local') {
    const res = await fetch(apiUrl(`/api/folders/${encodeURIComponent(id)}`), {
      method: 'DELETE',
    });
    if (!res.ok) {
      throw new Error(`Server returned HTTP ${res.status}`);
    }
    const json: ServerActionResult<{ id: string; deleted: boolean }> = await res.json();
    if (!json.success) {
      throw new Error(json.error || 'Failed to delete folder');
    }
  }
}

// ==========================================
// Document APIs
// ==========================================

export async function fetchDocuments(
  projectId: string,
  stage?: LifecycleStage,
  tag?: string,
  search?: string
): Promise<DocumentWithParsedFrontmatter[]> {
  if (getStorageMode() === 'local') {
    return getLocalDocuments(projectId, stage, tag, search);
  }

  try {
    const params = new URLSearchParams();
    if (stage) params.set('stage', stage);
    if (tag) params.set('tag', tag);
    if (search) params.set('search', search);

    const qs = params.toString();
    const endpoint = qs
      ? `/api/projects/${encodeURIComponent(projectId)}/documents?${qs}`
      : `/api/projects/${encodeURIComponent(projectId)}/documents`;

    const res = await fetch(apiUrl(endpoint));
    if (!res.ok) {
      throw new Error(`Server returned HTTP ${res.status}`);
    }
    const json: ServerActionResult<DocumentWithParsedFrontmatter[]> = await res.json();
    if (!json.success || !json.data) {
      throw new Error(json.error || 'Failed to fetch documents');
    }

    if (!stage && !tag && !search) {
      syncServerDocumentsToLocal(projectId, json.data).catch((err) => {
        console.warn('Background sync of server documents failed:', err);
      });
    }

    return json.data;
  } catch (err) {
    console.warn('Server fetchDocuments failed, falling back to local storage:', err);
    return getLocalDocuments(projectId, stage, tag, search);
  }
}

export async function fetchProjectTags(
  projectId: string
): Promise<{ tag: string; count: number }[]> {
  if (getStorageMode() === 'local') {
    const docs = await getLocalDocuments(projectId);
    const tagCountMap = new Map<string, number>();
    for (const doc of docs) {
      for (const t of doc.frontmatter?.tags || []) {
        tagCountMap.set(t, (tagCountMap.get(t) || 0) + 1);
      }
    }
    return Array.from(tagCountMap.entries()).map(([tag, count]) => ({ tag, count }));
  }

  try {
    const res = await fetch(apiUrl(`/api/projects/${encodeURIComponent(projectId)}/tags`));
    const json: ServerActionResult<{ tag: string; count: number }[]> = await res.json();
    if (!json.success || !json.data) {
      return [];
    }
    return json.data;
  } catch {
    return [];
  }
}

export async function fetchDocument(id: string): Promise<DocumentWithParsedFrontmatter> {
  if (getStorageMode() === 'local') {
    const doc = await getLocalDocument(id);
    if (!doc) throw new Error('Document not found in local vault');
    return doc;
  }

  try {
    const res = await fetch(apiUrl(`/api/documents/${encodeURIComponent(id)}`));
    const json: ServerActionResult<DocumentWithParsedFrontmatter> = await res.json();
    if (!json.success || !json.data) {
      throw new Error(json.error || 'Failed to fetch document');
    }
    return json.data;
  } catch {
    const doc = await getLocalDocument(id);
    if (!doc) throw new Error('Document not found');
    return doc;
  }
}

export async function saveDocumentApi(
  data: UpsertDocumentInput
): Promise<DocumentWithParsedFrontmatter> {
  let doc: DocumentWithParsedFrontmatter;

  if (getStorageMode() === 'local') {
    doc = await saveLocalDocument(data);
  } else {
    try {
      const res = await fetch(apiUrl('/api/documents'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      if (!res.ok) {
        throw new Error(`Server returned HTTP ${res.status}`);
      }
      const json: ServerActionResult<DocumentWithParsedFrontmatter> = await res.json();
      if (!json.success || !json.data) {
        throw new Error(json.error || 'Failed to save document');
      }
      doc = json.data;
    } catch (err) {
      console.warn('Server saveDocument failed, falling back to local storage:', err);
      doc = await saveLocalDocument(data);
    }
  }

  // Ensure mirrored to local IndexedDB
  try {
    await saveLocalDocument(doc);
  } catch (err) {
    console.warn('Failed to mirror document to local storage:', err);
  }

  return doc;
}

export async function deleteDocumentApi(id: string): Promise<boolean> {
  // Always delete locally first
  try {
    await deleteLocalDocument(id);
  } catch (err) {
    console.warn('Failed to delete document from local IndexedDB:', err);
  }

  if (getStorageMode() !== 'local') {
    const res = await fetch(apiUrl(`/api/documents/${encodeURIComponent(id)}`), {
      method: 'DELETE',
    });
    if (!res.ok) {
      throw new Error(`Server returned HTTP ${res.status}`);
    }
    const json: ServerActionResult<{ id: string; deleted: boolean }> = await res.json();
    if (!json.success) {
      throw new Error(json.error || 'Failed to delete document');
    }
  }

  return true;
}

// ==========================================
// Attachment APIs
// ==========================================

export async function uploadAttachmentApi(
  file: File,
  documentId?: string
): Promise<UploadAttachmentResult> {
  const formData = new FormData();
  formData.append('file', file);
  if (documentId) {
    formData.append('document_id', documentId);
  }

  const res = await fetch(apiUrl('/api/attachments'), {
    method: 'POST',
    body: formData,
  });
  const json: ServerActionResult<UploadAttachmentResult> = await res.json();
  if (!json.success || !json.data) {
    throw new Error(json.error || 'Failed to upload attachment');
  }
  return json.data;
}

export async function deleteAttachmentApi(id: string): Promise<boolean> {
  const res = await fetch(apiUrl(`/api/attachments/${encodeURIComponent(id)}`), {
    method: 'DELETE',
  });
  const json: ServerActionResult<{ id: string; deleted: boolean }> = await res.json();
  if (!json.success) {
    throw new Error(json.error || 'Failed to delete attachment');
  }
  return true;
}

// ==========================================
// Standalone Project & Component Todo APIs
// ==========================================

export async function fetchTodos(projectId: string): Promise<TodoItem[]> {
  const mode = getStorageMode();
  if (mode === 'local') {
    return getLocalTodos(projectId);
  }

  try {
    const res = await fetch(apiUrl(`/api/projects/${encodeURIComponent(projectId)}/todos`));
    if (!res.ok) {
      return getLocalTodos(projectId);
    }
    const json: ServerActionResult<TodoItem[]> = await res.json();
    if (!json.success || !json.data) {
      throw new Error(json.error || 'Failed to fetch todos');
    }
    return json.data;
  } catch {
    return getLocalTodos(projectId);
  }
}

export async function createTodoApi(data: CreateTodoInput): Promise<TodoItem> {
  const mode = getStorageMode();
  if (mode === 'local') {
    return createLocalTodo(data);
  }

  try {
    const res = await fetch(apiUrl('/api/todos'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    if (!res.ok) {
      return createLocalTodo(data);
    }
    const json: ServerActionResult<TodoItem> = await res.json();
    if (!json.success || !json.data) {
      throw new Error(json.error || 'Failed to create todo');
    }
    try {
      await saveLocalTodo(json.data);
    } catch {}
    return json.data;
  } catch {
    return createLocalTodo(data);
  }
}

export async function updateTodoApi(data: UpdateTodoInput): Promise<TodoItem> {
  const mode = getStorageMode();
  if (mode === 'local') {
    const existing = await getLocalTodo(data.id);
    if (!existing) throw new Error('Todo not found');
    const updated: TodoItem = {
      ...existing,
      text: data.text !== undefined ? data.text : existing.text,
      completed: data.completed !== undefined ? data.completed : existing.completed,
      folder_id: data.folder_id !== undefined ? data.folder_id : existing.folder_id,
      document_id: data.document_id !== undefined ? data.document_id : existing.document_id,
    };
    return saveLocalTodo(updated);
  }

  try {
    const res = await fetch(apiUrl(`/api/todos/${encodeURIComponent(data.id)}`), {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    if (!res.ok) {
      throw new Error('Failed to update todo on server');
    }
    const json: ServerActionResult<TodoItem> = await res.json();
    if (!json.success || !json.data) {
      throw new Error(json.error || 'Failed to update todo');
    }
    try {
      await saveLocalTodo(json.data);
    } catch {}
    return json.data;
  } catch (err) {
    throw err;
  }
}

export async function deleteTodoApi(id: string): Promise<boolean> {
  const mode = getStorageMode();
  if (mode === 'local') {
    await deleteLocalTodo(id);
    return true;
  }

  try {
    const res = await fetch(apiUrl(`/api/todos/${encodeURIComponent(id)}`), {
      method: 'DELETE',
    });
    const json: ServerActionResult<{ id: string }> = await res.json();
    if (!json.success) {
      throw new Error(json.error || 'Failed to delete todo');
    }
    try {
      await deleteLocalTodo(id);
    } catch {}
  } catch {
    await deleteLocalTodo(id);
  }

  return true;
}

// ==========================================
// Archived To-Do Tasks & Checklists
// ==========================================

export async function fetchArchives(projectId: string): Promise<ArchiveRecord[]> {
  if (getStorageMode() === 'local') {
    return getLocalArchives(projectId);
  }

  try {
    const res = await fetch(apiUrl(`/api/projects/${encodeURIComponent(projectId)}/archives`));
    if (!res.ok) {
      return getLocalArchives(projectId);
    }
    const json: ServerActionResult<ArchiveRecord[]> = await res.json();
    if (!json.success || !json.data) {
      throw new Error(json.error || 'Failed to fetch archives');
    }

    const serverArchives = json.data;
    try {
      const localArchives = await getLocalArchives(projectId);
      const serverIds = new Set(serverArchives.map((archive) => archive.id));
      for (const archive of localArchives) {
        if (!serverIds.has(archive.id)) {
          await deleteLocalArchive(archive.id);
        }
      }
      for (const archive of serverArchives) {
        await saveLocalArchive(archive);
      }
    } catch {}

    return serverArchives;
  } catch {
    return getLocalArchives(projectId);
  }
}

export async function createArchiveApi(data: CreateArchiveInput): Promise<ArchiveRecord> {
  if (getStorageMode() === 'local') {
    return createLocalArchive(data);
  }

  try {
    const res = await fetch(apiUrl('/api/archives'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    if (!res.ok) {
      return createLocalArchive(data);
    }
    const json: ServerActionResult<ArchiveRecord> = await res.json();
    if (!json.success || !json.data) {
      throw new Error(json.error || 'Failed to archive item');
    }
    try {
      await saveLocalArchive(json.data);
    } catch {}
    return json.data;
  } catch {
    return createLocalArchive(data);
  }
}

export async function createArchivesApi(items: CreateArchiveInput[]): Promise<ArchiveRecord[]> {
  if (items.length === 0) return [];
  if (getStorageMode() === 'local') {
    return Promise.all(items.map((item) => createLocalArchive(item)));
  }

  try {
    const res = await fetch(apiUrl('/api/archives/bulk'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ items }),
    });
    if (!res.ok) {
      return Promise.all(items.map((item) => createLocalArchive(item)));
    }
    const json: ServerActionResult<ArchiveRecord[]> = await res.json();
    if (!json.success || !json.data) {
      throw new Error(json.error || 'Failed to archive items');
    }
    try {
      for (const archive of json.data) {
        await saveLocalArchive(archive);
      }
    } catch {}
    return json.data;
  } catch {
    return Promise.all(items.map((item) => createLocalArchive(item)));
  }
}

export async function deleteArchiveApi(id: string): Promise<boolean> {
  if (getStorageMode() === 'local') {
    await deleteLocalArchive(id);
    return true;
  }

  try {
    const res = await fetch(apiUrl(`/api/archives/${encodeURIComponent(id)}`), {
      method: 'DELETE',
    });
    const json: ServerActionResult<{ id: string }> = await res.json();
    if (!json.success) {
      throw new Error(json.error || 'Failed to restore archive');
    }
    try {
      await deleteLocalArchive(id);
    } catch {}
  } catch {
    await deleteLocalArchive(id);
  }

  return true;
}

