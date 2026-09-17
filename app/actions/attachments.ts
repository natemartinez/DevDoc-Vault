'use server';

import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { getDb } from '@/lib/db';
import type { Attachment, ServerActionResult, UploadAttachmentResult } from '@/types/vault';

/**
 * Upload constraints & security rules
 */
const MAX_FILE_SIZE = 25 * 1024 * 1024; // 25 MB max per file
const RATE_LIMIT_WINDOW_MS = 60 * 1000; // 1 minute sliding window
const MAX_UPLOADS_PER_WINDOW = 30; // Max 30 files per window per client

/**
 * In-memory sliding window rate limiter for bulk upload mitigation
 */
interface RateLimitRecord {
  timestamps: number[];
}

const rateLimitMap = new Map<string, RateLimitRecord>();

// Clean up stale rate limiter entries periodically
const cleanupTimer = setInterval(() => {
  const now = Date.now();
  for (const [key, record] of rateLimitMap.entries()) {
    const validTimestamps = record.timestamps.filter((ts) => now - ts < RATE_LIMIT_WINDOW_MS);
    if (validTimestamps.length === 0) {
      rateLimitMap.delete(key);
    } else {
      record.timestamps = validTimestamps;
    }
  }
}, 60000);

// Allow Node event loop to exit without keeping the process open
if (typeof cleanupTimer === 'object' && 'unref' in cleanupTimer) {
  cleanupTimer.unref();
}

/**
 * Checks and records an upload attempt against the rate limit
 */
export function checkRateLimit(clientId: string = 'global_client'): {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
} {
  const now = Date.now();
  let record = rateLimitMap.get(clientId);

  if (!record) {
    record = { timestamps: [] };
    rateLimitMap.set(clientId, record);
  }

  // Filter timestamps outside current window
  record.timestamps = record.timestamps.filter((ts) => now - ts < RATE_LIMIT_WINDOW_MS);

  if (record.timestamps.length >= MAX_UPLOADS_PER_WINDOW) {
    const oldestTimestamp = record.timestamps[0];
    const retryAfterMs = RATE_LIMIT_WINDOW_MS - (now - oldestTimestamp);
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds: Math.ceil(retryAfterMs / 1000),
    };
  }

  record.timestamps.push(now);
  return {
    allowed: true,
    remaining: MAX_UPLOADS_PER_WINDOW - record.timestamps.length,
    retryAfterSeconds: 0,
  };
}

/**
 * Sanitizes a filename to prevent path traversal, control characters, and unsafe extensions
 */
export function sanitizeFilename(originalName: string): { safeName: string; extension: string } {
  // Strip null bytes and control characters
  const cleaned = originalName.replace(/[\x00-\x1f\x80-\x9f]/g, '').trim();

  // Extract base and extension safely
  const ext = path.extname(cleaned).toLowerCase().slice(0, 10);
  const base = path.basename(cleaned, ext);

  // Allow only alphanumeric, dashes, underscores
  const safeBase = base.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64) || 'file';

  return {
    safeName: safeBase,
    extension: ext,
  };
}

/**
 * Resolves and ensures the public vault assets storage directory
 */
export function getVaultAssetsDir(): string {
  const assetsDir = path.join(process.cwd(), 'public', 'vault_assets');
  if (!fs.existsSync(assetsDir)) {
    fs.mkdirSync(assetsDir, { recursive: true });
  }
  return assetsDir;
}

/**
 * Server Action: uploadAttachment
 * Reads a binary file from FormData, verifies rate limits and safety,
 * stores it to `./public/vault_assets/`, inserts into SQLite, and returns
 * the public relative URL and Markdown insertion tag.
 */
export async function uploadAttachment(
  formData: FormData,
  clientId?: string
): Promise<ServerActionResult<UploadAttachmentResult>> {
  try {
    // 1. Rate Limiting Check
    const rateCheck = checkRateLimit(clientId || 'default_uploader');
    if (!rateCheck.allowed) {
      return {
        success: false,
        error: `Upload rate limit reached (${MAX_UPLOADS_PER_WINDOW} files/min). Please wait ${rateCheck.retryAfterSeconds}s before uploading again.`,
      };
    }

    // 2. Extract File and document association from FormData
    const fileEntry = formData.get('file');
    const documentIdEntry = formData.get('document_id') || formData.get('documentId');
    const documentId = typeof documentIdEntry === 'string' && documentIdEntry.trim() !== ''
      ? documentIdEntry.trim()
      : null;

    if (!fileEntry || !(fileEntry instanceof Blob)) {
      return { success: false, error: 'No valid file provided in FormData (field "file")' };
    }

    const file = fileEntry as File;
    const originalFilename = file.name || 'attachment.bin';

    // 3. Validate File Size
    if (file.size > MAX_FILE_SIZE) {
      return {
        success: false,
        error: `File exceeds maximum allowed size of ${MAX_FILE_SIZE / (1024 * 1024)}MB`,
      };
    }

    // 4. Generate collision-resistant unique filename
    const { safeName, extension } = sanitizeFilename(originalFilename);
    const uniqueSuffix = `${Date.now()}_${crypto.randomBytes(6).toString('hex')}`;
    const uniqueFilename = `${safeName}_${uniqueSuffix}${extension}`;

    // 5. Ensure target directory and resolve path safely
    const assetsDir = getVaultAssetsDir();
    const destinationPath = path.join(assetsDir, uniqueFilename);

    // Path traversal verification
    const normalizedDest = path.normalize(destinationPath);
    if (!normalizedDest.startsWith(path.normalize(assetsDir))) {
      return { success: false, error: 'Security violation: invalid file destination path' };
    }

    // 6. Write binary file buffer to storage
    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    await fs.promises.writeFile(normalizedDest, buffer);

    // 7. Insert record into database using strictly parameterized SQL
    const db = getDb();
    const attachmentId = crypto.randomUUID();
    const mimeType = file.type || 'application/octet-stream';
    const createdAt = new Date().toISOString();
    const publicUrl = `/vault_assets/${uniqueFilename}`;

    const insertStmt = db.prepare(`
      INSERT INTO attachments (
        id, document_id, filename, file_path, mime_type, byte_size, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?)
    `);

    insertStmt.run(
      attachmentId,
      documentId,
      originalFilename,
      publicUrl,
      mimeType,
      file.size,
      createdAt
    );

    // 8. Generate appropriate Markdown embedding syntax
    const isImage = mimeType.startsWith('image/');
    const markdownTag = isImage
      ? `![${originalFilename}](${publicUrl})`
      : `[${originalFilename}](${publicUrl})`;

    const result: UploadAttachmentResult = {
      id: attachmentId,
      document_id: documentId,
      filename: originalFilename,
      file_path: publicUrl,
      mime_type: mimeType,
      byte_size: file.size,
      url: publicUrl,
      markdown_tag: markdownTag,
    };

    return {
      success: true,
      data: result,
    };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to upload attachment';
    return { success: false, error: message };
  }
}

/**
 * Server Action: getAttachmentsForDocument
 * Retrieves all attachments associated with a specific document ID.
 */
export async function getAttachmentsForDocument(
  documentId: string
): Promise<ServerActionResult<Attachment[]>> {
  try {
    if (!documentId) {
      return { success: false, error: 'Document ID is required' };
    }

    const db = getDb();
    const stmt = db.prepare(`
      SELECT id, document_id, filename, file_path, mime_type, byte_size, created_at
      FROM attachments
      WHERE document_id = ?
      ORDER BY created_at DESC
    `);

    const rows = stmt.all(documentId) as Attachment[];
    return { success: true, data: rows };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to fetch attachments';
    return { success: false, error: message };
  }
}

/**
 * Server Action: deleteAttachment
 * Removes attachment record from SQLite and unlinks the local file.
 */
export async function deleteAttachment(
  attachmentId: string
): Promise<ServerActionResult<{ id: string; deleted: boolean }>> {
  try {
    if (!attachmentId) {
      return { success: false, error: 'Attachment ID is required' };
    }

    const db = getDb();
    const getStmt = db.prepare('SELECT file_path FROM attachments WHERE id = ?');
    const row = getStmt.get(attachmentId) as { file_path: string } | undefined;

    if (!row) {
      return { success: false, error: 'Attachment not found' };
    }

    // Delete record from DB
    const deleteStmt = db.prepare('DELETE FROM attachments WHERE id = ?');
    deleteStmt.run(attachmentId);

    // Delete file from disk safely
    if (row.file_path && row.file_path.startsWith('/vault_assets/')) {
      const filename = path.basename(row.file_path);
      const filePath = path.join(getVaultAssetsDir(), filename);
      if (fs.existsSync(filePath)) {
        await fs.promises.unlink(filePath).catch(() => {});
      }
    }

    return {
      success: true,
      data: { id: attachmentId, deleted: true },
    };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : 'Failed to delete attachment';
    return { success: false, error: message };
  }
}
