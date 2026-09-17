import type {
  CreateProjectInput,
  DocumentWithParsedFrontmatter,
  LifecycleStage,
  Project,
  ServerActionResult,
  UploadAttachmentResult,
  UpsertDocumentInput,
} from '@/types/vault';
import {
  getLocalProjects,
  createLocalProject,
  getLocalDocuments,
  getLocalDocument,
  saveLocalDocument,
  deleteLocalDocument,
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
    const json: ServerActionResult<Project[]> = await res.json();
    if (!json.success || !json.data) {
      throw new Error(json.error || 'Failed to fetch projects');
    }
    return json.data;
  } catch (err) {
    // If server unreachable, gracefully fallback to local
    console.warn('Server fetchProjects failed, falling back to local storage:', err);
    return getLocalProjects();
  }
}

export async function createProjectApi(data: CreateProjectInput): Promise<Project> {
  if (getStorageMode() === 'local') {
    return createLocalProject(data.name);
  }

  try {
    const res = await fetch(apiUrl('/api/projects'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    const json: ServerActionResult<Project> = await res.json();
    if (!json.success || !json.data) {
      throw new Error(json.error || 'Failed to create project');
    }
    return json.data;
  } catch {
    return createLocalProject(data.name);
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
    const json: ServerActionResult<DocumentWithParsedFrontmatter[]> = await res.json();
    if (!json.success || !json.data) {
      throw new Error(json.error || 'Failed to fetch documents');
    }
    return json.data;
  } catch {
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
  if (getStorageMode() === 'local') {
    return saveLocalDocument(data);
  }

  try {
    const res = await fetch(apiUrl('/api/documents'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    const json: ServerActionResult<DocumentWithParsedFrontmatter> = await res.json();
    if (!json.success || !json.data) {
      throw new Error(json.error || 'Failed to save document');
    }
    return json.data;
  } catch {
    // If remote save fails, save locally
    return saveLocalDocument(data);
  }
}

export async function deleteDocumentApi(id: string): Promise<boolean> {
  if (getStorageMode() === 'local') {
    await deleteLocalDocument(id);
    return true;
  }

  try {
    const res = await fetch(apiUrl(`/api/documents/${encodeURIComponent(id)}`), {
      method: 'DELETE',
    });
    const json: ServerActionResult<{ id: string; deleted: boolean }> = await res.json();
    if (!json.success) {
      throw new Error(json.error || 'Failed to delete document');
    }
    return true;
  } catch {
    await deleteLocalDocument(id);
    return true;
  }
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
