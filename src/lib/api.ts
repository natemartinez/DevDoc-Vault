import type {
  CreateProjectInput,
  DocumentWithParsedFrontmatter,
  LifecycleStage,
  Project,
  ServerActionResult,
  UploadAttachmentResult,
  UpsertDocumentInput,
} from '@/types/vault';

export async function fetchProjects(): Promise<Project[]> {
  const res = await fetch('/api/projects');
  const json: ServerActionResult<Project[]> = await res.json();
  if (!json.success || !json.data) {
    throw new Error(json.error || 'Failed to fetch projects');
  }
  return json.data;
}

export async function createProjectApi(data: CreateProjectInput): Promise<Project> {
  const res = await fetch('/api/projects', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  const json: ServerActionResult<Project> = await res.json();
  if (!json.success || !json.data) {
    throw new Error(json.error || 'Failed to create project');
  }
  return json.data;
}

export async function fetchDocuments(
  projectId: string,
  stage?: LifecycleStage,
  tag?: string,
  search?: string
): Promise<DocumentWithParsedFrontmatter[]> {
  const params = new URLSearchParams();
  if (stage) params.set('stage', stage);
  if (tag) params.set('tag', tag);
  if (search) params.set('search', search);

  const qs = params.toString();
  const url = qs
    ? `/api/projects/${encodeURIComponent(projectId)}/documents?${qs}`
    : `/api/projects/${encodeURIComponent(projectId)}/documents`;

  const res = await fetch(url);
  const json: ServerActionResult<DocumentWithParsedFrontmatter[]> = await res.json();
  if (!json.success || !json.data) {
    throw new Error(json.error || 'Failed to fetch documents');
  }
  return json.data;
}

export async function fetchProjectTags(
  projectId: string
): Promise<{ tag: string; count: number }[]> {
  const res = await fetch(`/api/projects/${encodeURIComponent(projectId)}/tags`);
  const json: ServerActionResult<{ tag: string; count: number }[]> = await res.json();
  if (!json.success || !json.data) {
    throw new Error(json.error || 'Failed to fetch project tags');
  }
  return json.data;
}

export async function fetchDocument(id: string): Promise<DocumentWithParsedFrontmatter> {
  const res = await fetch(`/api/documents/${encodeURIComponent(id)}`);
  const json: ServerActionResult<DocumentWithParsedFrontmatter> = await res.json();
  if (!json.success || !json.data) {
    throw new Error(json.error || 'Failed to fetch document');
  }
  return json.data;
}

export async function saveDocumentApi(
  data: UpsertDocumentInput
): Promise<DocumentWithParsedFrontmatter> {
  const res = await fetch('/api/documents', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  const json: ServerActionResult<DocumentWithParsedFrontmatter> = await res.json();
  if (!json.success || !json.data) {
    throw new Error(json.error || 'Failed to save document');
  }
  return json.data;
}

export async function deleteDocumentApi(id: string): Promise<boolean> {
  const res = await fetch(`/api/documents/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
  const json: ServerActionResult<{ id: string; deleted: boolean }> = await res.json();
  if (!json.success) {
    throw new Error(json.error || 'Failed to delete document');
  }
  return true;
}

export async function uploadAttachmentApi(
  file: File,
  documentId?: string
): Promise<UploadAttachmentResult> {
  const formData = new FormData();
  formData.append('file', file);
  if (documentId) {
    formData.append('document_id', documentId);
  }

  const res = await fetch('/api/attachments', {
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
  const res = await fetch(`/api/attachments/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  });
  const json: ServerActionResult<{ id: string; deleted: boolean }> = await res.json();
  if (!json.success) {
    throw new Error(json.error || 'Failed to delete attachment');
  }
  return true;
}
