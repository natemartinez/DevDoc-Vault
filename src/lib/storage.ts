/**
 * DevDoc Vault - Client-Side Storage & Sync Engine
 * Provides offline-first IndexedDB persistence for standalone mobile APKs,
 * portable .vault.json file export/import, and bidirectional LAN sync.
 */

import type {
  Attachment,
  DocumentWithParsedFrontmatter,
  Folder,
  Project,
  ProjectCategory,
  LifecycleStage,
  TodoItem,
  CreateTodoInput,
  UpdateTodoInput,
  ArchiveRecord,
  CreateArchiveInput,
} from '@/types/vault';
import { extractFrontmatter } from './frontmatter';

const DB_NAME = 'DevDocVaultOffline';
const DB_VERSION = 4;

/**
 * Open or upgrade the client-side IndexedDB
 */
function openIndexedDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = (event) => {
      const db = (event.target as IDBOpenDBRequest).result;
      const tx = (event.target as IDBOpenDBRequest).transaction;

      if (!db.objectStoreNames.contains('projects')) {
        db.createObjectStore('projects', { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains('folders')) {
        const folderStore = db.createObjectStore('folders', { keyPath: 'id' });
        folderStore.createIndex('project_id', 'project_id', { unique: false });
      }
      if (!db.objectStoreNames.contains('documents')) {
        const docStore = db.createObjectStore('documents', { keyPath: 'id' });
        docStore.createIndex('project_id', 'project_id', { unique: false });
        docStore.createIndex('updated_at', 'updated_at', { unique: false });
        docStore.createIndex('folder_id', 'folder_id', { unique: false });
      } else if (tx) {
        const docStore = tx.objectStore('documents');
        if (!docStore.indexNames.contains('folder_id')) {
          docStore.createIndex('folder_id', 'folder_id', { unique: false });
        }
      }
      if (!db.objectStoreNames.contains('attachments')) {
        const attStore = db.createObjectStore('attachments', { keyPath: 'id' });
        attStore.createIndex('document_id', 'document_id', { unique: false });
      }
      if (!db.objectStoreNames.contains('todos')) {
        const todoStore = db.createObjectStore('todos', { keyPath: 'id' });
        todoStore.createIndex('project_id', 'project_id', { unique: false });
        todoStore.createIndex('folder_id', 'folder_id', { unique: false });
      }
      if (!db.objectStoreNames.contains('archives')) {
        const archiveStore = db.createObjectStore('archives', { keyPath: 'id' });
        archiveStore.createIndex('project_id', 'project_id', { unique: false });
        archiveStore.createIndex('document_id', 'document_id', { unique: false });
        archiveStore.createIndex('target_id', 'target_id', { unique: false });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

/**
 * Generic IndexedDB helper for all records in a store
 */
async function getAllFromStore<T>(storeName: string): Promise<T[]> {
  const db = await openIndexedDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly');
    const store = tx.objectStore(storeName);
    const req = store.getAll();
    req.onsuccess = () => resolve(req.result as T[]);
    req.onerror = () => reject(req.error);
  });
}

/**
 * Generic IndexedDB helper to put a record
 */
async function putToStore<T>(storeName: string, item: T): Promise<void> {
  const db = await openIndexedDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    const store = tx.objectStore(storeName);
    const req = store.put(item);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

/**
 * Generic IndexedDB helper to delete a record
 */
async function deleteFromStore(storeName: string, id: string): Promise<void> {
  const db = await openIndexedDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    const store = tx.objectStore(storeName);
    const req = store.delete(id);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

// ==========================================
// Offline CRUD operations (Used on Mobile Standalone)
// ==========================================

export async function getLocalProjects(): Promise<Project[]> {
  const projects = await getAllFromStore<Project>('projects');
  if (projects.length === 0) {
    // Seed initial demo project for mobile
    const defaultProj: Project = {
      id: 'default-mobile-project',
      name: 'Mobile Engineering Vault',
      slug: 'mobile-engineering-vault',
      description: 'Local-first offline engineering vault for mobile and edge workflows.',
      category: 'active',
      created_at: new Date().toISOString(),
    };
    await putToStore('projects', defaultProj);

    // Seed initial demo document
    const defaultDoc: DocumentWithParsedFrontmatter = {
      id: 'welcome-mobile-doc',
      project_id: defaultProj.id,
      folder_id: null,
      title: 'Welcome to DevDoc Vault Mobile',
      stage: 'architecture' as LifecycleStage,
      archetype: 'adr',
      frontmatter_json: JSON.stringify({
        title: 'Welcome to DevDoc Vault Mobile',
        status: 'approved',
        tags: ['mobile', 'offline', 'quickstart'],
        version: '1.0.0',
      }),
      content_md: `---
title: Welcome to DevDoc Vault Mobile
status: approved
tags: [mobile, offline, quickstart]
version: "1.0.0"
---

# DevDoc Vault on Mobile

You are running DevDoc Vault directly on your mobile device!

### How Work Conversion Works:
1. **Offline-First**: All edits are safely saved locally on your phone.
2. **Convert to PC**:
   - Tap **Sync & Transfer** at the top.
   - Choose **Export Vault (.json)** to generate a backup file.
   - Send this file to your computer (via email, cloud drive, or USB) and click **Import Vault** on your PC to load everything!
3. **Direct Wi-Fi Sync**:
   - If your phone is on the same Wi-Fi network as your PC, enter your PC's IP address (e.g. \`http://192.168.x.x:3000\`).
   - Tap **Sync with PC** to instantly push mobile work to your computer.
`,
      frontmatter: {
        title: 'Welcome to DevDoc Vault Mobile',
        status: 'approved',
        tags: ['mobile', 'offline', 'quickstart'],
        version: '1.0.0',
      },
      updated_at: new Date().toISOString(),
    };
    await putToStore('documents', defaultDoc);

    return [defaultProj];
  }
  return projects;
}

export async function createLocalProject(name: string, description?: string, category?: ProjectCategory): Promise<Project> {
  const proj: Project = {
    id: crypto.randomUUID ? crypto.randomUUID() : `proj-${Date.now()}`,
    name: name.trim(),
    slug: name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, ''),
    description: description?.trim() || '',
    category: category || 'active',
    created_at: new Date().toISOString(),
  };
  await putToStore('projects', proj);
  return proj;
}

export async function renameLocalProject(
  id: string,
  name: string,
  description?: string,
  category?: ProjectCategory
): Promise<Project> {
  const projects = await getAllFromStore<Project>('projects');
  const existing = projects.find((p) => p.id === id);
  if (!existing) {
    throw new Error(`Project not found with ID: ${id}`);
  }
  const updated: Project = {
    ...existing,
    name: name.trim(),
    slug: name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, ''),
    ...(description !== undefined ? { description: description.trim() } : {}),
    ...(category !== undefined ? { category } : {}),
  };
  await putToStore('projects', updated);
  return updated;
}

export async function saveLocalProject(project: Project): Promise<void> {
  await putToStore('projects', project);
}

export async function deleteLocalProject(id: string): Promise<void> {
  await deleteFromStore('projects', id);
  const allFolders = await getAllFromStore<Folder>('folders');
  for (const folder of allFolders) {
    if (folder.project_id === id) {
      await deleteFromStore('folders', folder.id);
    }
  }
  const allDocs = await getAllFromStore<DocumentWithParsedFrontmatter>('documents');
  for (const doc of allDocs) {
    if (doc.project_id === id) {
      await deleteFromStore('documents', doc.id);
    }
  }
  const allArchives = await getAllFromStore<ArchiveRecord>('archives');
  for (const archive of allArchives) {
    if (archive.project_id === id) {
      await deleteFromStore('archives', archive.id);
    }
  }
}

export async function syncServerProjectsToLocal(serverProjects: Project[]): Promise<void> {
  const localProjects = await getAllFromStore<Project>('projects');
  const serverIds = new Set(serverProjects.map((p) => p.id));

  // Remove local projects that no longer exist on the server
  for (const lp of localProjects) {
    if (!serverIds.has(lp.id)) {
      await deleteLocalProject(lp.id);
    }
  }

  // Save/update server projects to local store
  for (const sp of serverProjects) {
    await putToStore('projects', sp);
  }
}

export async function syncServerFoldersToLocal(projectId: string, serverFolders: Folder[]): Promise<void> {
  const localFolders = await getLocalFolders(projectId);
  const serverIds = new Set(serverFolders.map((f) => f.id));

  // Remove local folders that were deleted on the server
  for (const lf of localFolders) {
    if (!serverIds.has(lf.id)) {
      await deleteFromStore('folders', lf.id);
    }
  }

  // Save/update server folders to local store
  for (const sf of serverFolders) {
    await putToStore('folders', sf);
  }
}

export async function syncServerDocumentsToLocal(
  projectId: string,
  serverDocs: DocumentWithParsedFrontmatter[]
): Promise<void> {
  const localDocs = await getLocalDocuments(projectId);
  const serverIds = new Set(serverDocs.map((d) => d.id));

  // Remove local docs that were deleted on the server
  for (const ld of localDocs) {
    if (!serverIds.has(ld.id)) {
      await deleteFromStore('documents', ld.id);
    }
  }

  // Save/update server docs to local store
  for (const sd of serverDocs) {
    await putToStore('documents', sd);
  }
}

// ==========================================
// Offline Folder CRUD operations
// ==========================================

export async function getLocalFolders(projectId: string): Promise<Folder[]> {
  const allFolders = await getAllFromStore<Folder>('folders');
  return allFolders
    .filter((f) => f.project_id === projectId)
    .map((f) => ({ ...f, stage: f.stage || 'architecture' }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

export async function createLocalFolder(
  projectId: string,
  name: string,
  stage: LifecycleStage = 'architecture'
): Promise<Folder> {
  const folder: Folder = {
    id: crypto.randomUUID ? crypto.randomUUID() : `folder-${Date.now()}`,
    project_id: projectId,
    name: name.trim(),
    stage,
    created_at: new Date().toISOString(),
  };
  await putToStore('folders', folder);
  return folder;
}

export async function renameLocalFolder(
  id: string,
  name: string,
  stage?: LifecycleStage
): Promise<Folder> {
  const folders = await getAllFromStore<Folder>('folders');
  const existing = folders.find((f) => f.id === id);
  if (!existing) {
    throw new Error(`Folder not found with ID: ${id}`);
  }
  const updated: Folder = {
    ...existing,
    name: name.trim(),
    stage: stage || existing.stage || 'architecture',
  };
  await putToStore('folders', updated);
  return updated;
}

export async function deleteLocalFolder(id: string): Promise<void> {
  // Safe unlinking: unassign documents in this folder rather than deleting them
  const allDocs = await getAllFromStore<DocumentWithParsedFrontmatter>('documents');
  for (const doc of allDocs) {
    if (doc.folder_id === id) {
      const updated: DocumentWithParsedFrontmatter = {
        ...doc,
        folder_id: null,
      };
      await putToStore('documents', updated);
    }
  }
  await deleteFromStore('folders', id);
}

// ==========================================
// Offline Document CRUD operations
// ==========================================

export async function getLocalDocuments(
  projectId: string,
  stage?: LifecycleStage,
  tag?: string,
  search?: string
): Promise<DocumentWithParsedFrontmatter[]> {
  const allDocs = await getAllFromStore<DocumentWithParsedFrontmatter>('documents');
  return allDocs.filter((doc) => {
    if (doc.project_id !== projectId) return false;
    if (stage && doc.stage !== stage) return false;
    if (tag && !(doc.frontmatter?.tags || []).includes(tag)) return false;
    if (search) {
      const q = search.toLowerCase();
      const matchTitle = doc.title.toLowerCase().includes(q);
      const matchContent = doc.content_md.toLowerCase().includes(q);
      const matchTag = (doc.frontmatter?.tags || []).some((t) => t.toLowerCase().includes(q));
      if (!matchTitle && !matchContent && !matchTag) return false;
    }
    return true;
  });
}

export async function getLocalDocument(id: string): Promise<DocumentWithParsedFrontmatter | null> {
  const db = await openIndexedDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('documents', 'readonly');
    const store = tx.objectStore('documents');
    const req = store.get(id);
    req.onsuccess = () => resolve(req.result || null);
    req.onerror = () => reject(req.error);
  });
}

export async function saveLocalDocument(
  docData: Partial<DocumentWithParsedFrontmatter> & { project_id: string; title: string; content_md: string; stage: LifecycleStage }
): Promise<DocumentWithParsedFrontmatter> {
  const id = docData.id || (crypto.randomUUID ? crypto.randomUUID() : `doc-${Date.now()}`);
  const { frontmatter } = extractFrontmatter(docData.content_md);
  const now = new Date().toISOString();

  const doc: DocumentWithParsedFrontmatter = {
    id,
    project_id: docData.project_id,
    folder_id: docData.folder_id !== undefined ? docData.folder_id : null,
    title: docData.title,
    stage: docData.stage,
    archetype: docData.archetype || 'adr',
    frontmatter_json: JSON.stringify(frontmatter),
    content_md: docData.content_md,
    frontmatter,
    updated_at: now,
  };

  await putToStore('documents', doc);
  return doc;
}

export async function deleteLocalDocument(id: string): Promise<void> {
  await deleteFromStore('documents', id);
  const allArchives = await getAllFromStore<ArchiveRecord>('archives');
  for (const archive of allArchives) {
    if (archive.document_id === id) {
      await deleteFromStore('archives', archive.id);
    }
  }
}

// ==========================================
// Standalone Project & Component Todos
// ==========================================

export async function getLocalTodos(projectId?: string): Promise<TodoItem[]> {
  const allTodos = await getAllFromStore<TodoItem>('todos');
  return allTodos
    .filter((t) => (!projectId ? true : t.project_id === projectId))
    .sort((a, b) => Number(a.completed) - Number(b.completed) || b.created_at.localeCompare(a.created_at));
}

export async function getLocalTodo(id: string): Promise<TodoItem | null> {
  const db = await openIndexedDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('todos', 'readonly');
    const store = tx.objectStore('todos');
    const req = store.get(id);
    req.onsuccess = () => resolve(req.result || null);
    req.onerror = () => reject(req.error);
  });
}

export async function createLocalTodo(data: CreateTodoInput): Promise<TodoItem> {
  const id = crypto.randomUUID ? crypto.randomUUID() : `todo-${Date.now()}`;
  const now = new Date().toISOString();
  const todo: TodoItem = {
    id,
    project_id: data.project_id,
    folder_id: data.folder_id || null,
    document_id: data.document_id || null,
    text: data.text.trim(),
    completed: false,
    source: 'standalone',
    created_at: now,
    updated_at: now,
  };
  await putToStore('todos', todo);
  return todo;
}

export async function saveLocalTodo(todo: TodoItem): Promise<TodoItem> {
  const now = new Date().toISOString();
  const updated = { ...todo, updated_at: now };
  await putToStore('todos', updated);
  return updated;
}

export async function deleteLocalTodo(id: string): Promise<void> {
  await deleteFromStore('todos', id);
  const allArchives = await getAllFromStore<ArchiveRecord>('archives');
  for (const archive of allArchives) {
    if (archive.target_id === id) {
      await deleteFromStore('archives', archive.id);
    }
  }
}

// ==========================================
// Archived To-Do Tasks & Checklists
// ==========================================

export async function getLocalArchives(projectId?: string): Promise<ArchiveRecord[]> {
  const allArchives = await getAllFromStore<ArchiveRecord>('archives');
  return allArchives
    .filter((archive) => (!projectId ? true : archive.project_id === projectId))
    .sort((a, b) => b.archived_at.localeCompare(a.archived_at));
}

export async function saveLocalArchive(archive: ArchiveRecord): Promise<ArchiveRecord> {
  await putToStore('archives', archive);
  return archive;
}

export async function createLocalArchive(data: CreateArchiveInput): Promise<ArchiveRecord> {
  const existing = (await getLocalArchives(data.project_id)).find(
    (archive) => archive.scope === data.scope && archive.target_id === data.target_id
  );
  const record: ArchiveRecord = {
    id: existing?.id || (crypto.randomUUID ? crypto.randomUUID() : `archive-${Date.now()}`),
    project_id: data.project_id,
    document_id: data.document_id || null,
    folder_id: data.folder_id || null,
    section_title: data.section_title || undefined,
    scope: data.scope,
    target_id: data.target_id,
    text: data.text || undefined,
    archived_at: new Date().toISOString(),
  };
  return saveLocalArchive(record);
}

export async function deleteLocalArchive(id: string): Promise<void> {
  await deleteFromStore('archives', id);
}

// ==========================================
// File Export & Import (Mobile <-> PC)
// ==========================================

export interface VaultBackupFile {
  vaultVersion: string;
  exportedAt: string;
  sourceDevice: string;
  projects: Project[];
  folders?: Folder[];
  documents: DocumentWithParsedFrontmatter[];
  attachments: (Attachment & { data_base64?: string })[];
}

/**
 * Triggers a download of the current vault data as a .json file
 */
export async function downloadVaultBackup(isServerMode: boolean, serverUrl?: string): Promise<void> {
  let vaultData: VaultBackupFile;

  if (isServerMode) {
    const base = serverUrl ? serverUrl.replace(/\/$/, '') : '';
    const res = await fetch(`${base}/api/vault/export`);
    if (!res.ok) throw new Error('Failed to export vault from server');
    vaultData = await res.json();
  } else {
    const projects = await getLocalProjects();
    const folders = await getAllFromStore<Folder>('folders');
    const documents = await getAllFromStore<DocumentWithParsedFrontmatter>('documents');
    const attachments = await getAllFromStore<Attachment>('attachments');

    vaultData = {
      vaultVersion: '1.0',
      exportedAt: new Date().toISOString(),
      sourceDevice: 'Mobile Standalone (Local Vault)',
      projects,
      folders,
      documents,
      attachments,
    };
  }

  const blob = new Blob([JSON.stringify(vaultData, null, 2)], {
    type: 'application/json',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  const dateStr = new Date().toISOString().slice(0, 10);
  a.download = `devdoc-vault-backup-${dateStr}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

/**
 * Imports a vault backup file into either the PC server or mobile local storage
 */
export async function importVaultFile(
  file: File,
  isServerMode: boolean,
  serverUrl?: string
): Promise<{ projectsImported: number; documentsImported: number }> {
  const text = await file.text();
  const vaultData: VaultBackupFile = JSON.parse(text);

  if (!vaultData.projects || !vaultData.documents) {
    throw new Error('Invalid vault backup format');
  }

  if (isServerMode) {
    const base = serverUrl ? serverUrl.replace(/\/$/, '') : '';
    const res = await fetch(`${base}/api/vault/import`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(vaultData),
    });
    const result = await res.json();
    if (!result.success) throw new Error(result.error || 'Server import failed');
    return result.data;
  } else {
    // Import into IndexedDB
    let pCount = 0;
    let dCount = 0;

    for (const proj of vaultData.projects) {
      await putToStore('projects', proj);
      pCount++;
    }

    if (vaultData.folders) {
      for (const folder of vaultData.folders) {
        await putToStore('folders', folder);
      }
    }

    const localDocs = await getAllFromStore<DocumentWithParsedFrontmatter>('documents');
    const localMap = new Map(localDocs.map((d) => [d.id, d]));

    for (const doc of vaultData.documents) {
      const existing = localMap.get(doc.id);
      if (!existing || new Date(doc.updated_at).getTime() >= new Date(existing.updated_at).getTime()) {
        await putToStore('documents', doc);
        dCount++;
      }
    }

    return { projectsImported: pCount, documentsImported: dCount };
  }
}

/**
 * Direct Wi-Fi sync between local mobile IndexedDB and remote PC server
 */
export async function syncLocalWithRemote(serverUrl: string): Promise<{
  pushed: number;
  pulled: number;
}> {
  const base = serverUrl.replace(/\/$/, '');

  // 1. Pull changes from PC server
  const pullRes = await fetch(`${base}/api/sync/pull`);
  if (!pullRes.ok) throw new Error('Could not connect to PC server for sync');
  const pullJson = await pullRes.json();
  if (!pullJson.success) throw new Error(pullJson.error || 'Sync pull failed');

  const remoteProjects: Project[] = pullJson.data.projects || [];
  const remoteFolders: Folder[] = pullJson.data.folders || [];
  const remoteDocs: DocumentWithParsedFrontmatter[] = pullJson.data.documents || [];

  // Update local IndexedDB with remote projects, removing projects deleted remotely
  const remoteProjIds = new Set(remoteProjects.map((p) => p.id));
  const currentLocalProjects = await getAllFromStore<Project>('projects');
  for (const lp of currentLocalProjects) {
    if (!remoteProjIds.has(lp.id)) {
      await deleteLocalProject(lp.id);
    }
  }
  for (const proj of remoteProjects) {
    await putToStore('projects', proj);
  }

  // Update local folders, removing folders deleted remotely
  const remoteFolderIds = new Set(remoteFolders.map((f) => f.id));
  const currentLocalFolders = await getAllFromStore<Folder>('folders');
  for (const lf of currentLocalFolders) {
    if (!remoteFolderIds.has(lf.id)) {
      await deleteFromStore('folders', lf.id);
    }
  }
  for (const folder of remoteFolders) {
    await putToStore('folders', folder);
  }

  const localDocs = await getAllFromStore<DocumentWithParsedFrontmatter>('documents');
  const localMap = new Map(localDocs.map((d) => [d.id, d]));

  let pulledCount = 0;
  for (const doc of remoteDocs) {
    const existing = localMap.get(doc.id);
    if (!existing || new Date(doc.updated_at).getTime() > new Date(existing.updated_at).getTime()) {
      await putToStore('documents', doc);
      pulledCount++;
    }
  }

  // 2. Identify newer local docs to push to PC server
  const remoteMap = new Map(remoteDocs.map((d) => [d.id, d]));
  const toPushDocs: DocumentWithParsedFrontmatter[] = [];

  for (const localDoc of localDocs) {
    const remote = remoteMap.get(localDoc.id);
    if (!remote || new Date(localDoc.updated_at).getTime() > new Date(remote.updated_at).getTime()) {
      toPushDocs.push(localDoc);
    }
  }

  const localProjects = await getAllFromStore<Project>('projects');
  const localFolders = await getAllFromStore<Folder>('folders');
  let pushedCount = 0;

  if (toPushDocs.length > 0) {
    const pushRes = await fetch(`${base}/api/sync/push`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        projects: localProjects,
        folders: localFolders,
        documents: toPushDocs,
      }),
    });
    const pushJson = await pushRes.json();
    if (!pushJson.success) throw new Error(pushJson.error || 'Sync push failed');
    pushedCount = toPushDocs.length;
  }

  return { pushed: pushedCount, pulled: pulledCount };
}
