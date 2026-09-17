var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));

// server.ts
var import_config = require("dotenv/config");
var import_express = __toESM(require("express"), 1);
var import_path4 = __toESM(require("path"), 1);
var import_fs4 = __toESM(require("fs"), 1);
var import_os = __toESM(require("os"), 1);
var import_multer = __toESM(require("multer"), 1);
var import_vite = require("vite");

// lib/db/index.ts
var import_better_sqlite3 = __toESM(require("better-sqlite3"), 1);
var import_fs = __toESM(require("fs"), 1);
var import_path = __toESM(require("path"), 1);
var dbInstance = null;
function getDatabasePath() {
  if (process.env.VAULT_DB_PATH) {
    return process.env.VAULT_DB_PATH;
  }
  const dataDir = import_path.default.join(process.cwd(), "data");
  return import_path.default.join(dataDir, "vault.db");
}
function runMigrations(db) {
  db.transaction(() => {
    db.exec(`
      CREATE TABLE IF NOT EXISTS projects (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        slug TEXT UNIQUE NOT NULL,
        created_at TEXT NOT NULL
      );
    `);
    db.exec(`
      CREATE TABLE IF NOT EXISTS documents (
        id TEXT PRIMARY KEY,
        project_id TEXT NOT NULL,
        title TEXT NOT NULL,
        stage TEXT NOT NULL CHECK(stage IN ('architecture', 'development', 'testing', 'deployment', 'operations')),
        archetype TEXT NOT NULL,
        frontmatter_json TEXT NOT NULL DEFAULT '{}',
        content_md TEXT NOT NULL DEFAULT '',
        updated_at TEXT NOT NULL,
        FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE
      );
    `);
    db.exec(`
      CREATE TABLE IF NOT EXISTS attachments (
        id TEXT PRIMARY KEY,
        document_id TEXT,
        filename TEXT NOT NULL,
        file_path TEXT NOT NULL,
        mime_type TEXT NOT NULL,
        byte_size INTEGER NOT NULL,
        created_at TEXT NOT NULL,
        FOREIGN KEY (document_id) REFERENCES documents(id) ON DELETE SET NULL
      );
    `);
    db.exec(`
      CREATE INDEX IF NOT EXISTS idx_projects_slug ON projects(slug);
      CREATE INDEX IF NOT EXISTS idx_documents_project_id ON documents(project_id);
      CREATE INDEX IF NOT EXISTS idx_documents_stage ON documents(stage);
      CREATE INDEX IF NOT EXISTS idx_documents_project_stage ON documents(project_id, stage);
      CREATE INDEX IF NOT EXISTS idx_documents_updated_at ON documents(updated_at DESC);
      CREATE INDEX IF NOT EXISTS idx_attachments_document_id ON attachments(document_id);
    `);
  })();
}
function getDb() {
  if (dbInstance) {
    return dbInstance;
  }
  const dbPath = getDatabasePath();
  const dbDir = import_path.default.dirname(dbPath);
  if (!import_fs.default.existsSync(dbDir)) {
    import_fs.default.mkdirSync(dbDir, { recursive: true });
  }
  const db = new import_better_sqlite3.default(dbPath, {
    // verbose: process.env.NODE_ENV === 'development' ? console.log : undefined
  });
  db.pragma("journal_mode = WAL");
  db.pragma("foreign_keys = ON");
  db.pragma("synchronous = NORMAL");
  db.pragma("busy_timeout = 5000");
  runMigrations(db);
  dbInstance = db;
  return dbInstance;
}

// app/actions/documents.ts
var import_crypto = __toESM(require("crypto"), 1);
function slugify(text) {
  return text.toString().toLowerCase().trim().replace(/\s+/g, "-").replace(/[^\w-]+/g, "").replace(/--+/g, "-").replace(/^-+/, "").replace(/-+$/, "") || "untitled";
}
function extractFrontmatter(markdown) {
  const frontmatterRegex = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/;
  const match = markdown.match(frontmatterRegex);
  if (!match) {
    return { frontmatter: {}, rawYaml: "", body: markdown };
  }
  const rawYaml = match[1];
  const body = markdown.slice(match[0].length);
  const frontmatter = {};
  let currentKey = "";
  let inArray = false;
  const lines = rawYaml.split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) continue;
    if (trimmed.startsWith("- ") && inArray && currentKey) {
      const itemVal = trimmed.substring(2).trim().replace(/^['"](.*)['"]$/, "$1");
      if (!Array.isArray(frontmatter[currentKey])) {
        frontmatter[currentKey] = [];
      }
      frontmatter[currentKey].push(itemVal);
      continue;
    }
    const colonIdx = trimmed.indexOf(":");
    if (colonIdx !== -1) {
      const key = trimmed.slice(0, colonIdx).trim();
      const valStr = trimmed.slice(colonIdx + 1).trim();
      currentKey = key;
      if (!valStr) {
        inArray = true;
        frontmatter[key] = [];
      } else if (valStr.startsWith("[") && valStr.endsWith("]")) {
        const items = valStr.slice(1, -1).split(",").map((s) => s.trim().replace(/^['"](.*)['"]$/, "$1")).filter(Boolean);
        frontmatter[key] = items;
        inArray = false;
      } else {
        inArray = false;
        const unquoted = valStr.replace(/^['"](.*)['"]$/, "$1");
        if (unquoted === "true") {
          frontmatter[key] = true;
        } else if (unquoted === "false") {
          frontmatter[key] = false;
        } else if (!Number.isNaN(Number(unquoted)) && unquoted !== "") {
          frontmatter[key] = Number(unquoted);
        } else {
          frontmatter[key] = unquoted;
        }
      }
    }
  }
  return { frontmatter, rawYaml, body };
}
function formatDocumentRecord(doc) {
  let parsed = {};
  try {
    parsed = JSON.parse(doc.frontmatter_json || "{}");
  } catch {
    parsed = {};
  }
  return {
    ...doc,
    frontmatter: parsed
  };
}
async function createProject(data) {
  try {
    if (!data.name || data.name.trim() === "") {
      return { success: false, error: "Project name is required" };
    }
    const db = getDb();
    const id = import_crypto.default.randomUUID();
    const baseSlug = slugify(data.slug || data.name);
    const createdAt = (/* @__PURE__ */ new Date()).toISOString();
    let slug = baseSlug;
    let counter = 1;
    const checkSlugStmt = db.prepare("SELECT id FROM projects WHERE slug = ?");
    while (checkSlugStmt.get(slug)) {
      slug = `${baseSlug}-${counter++}`;
    }
    const insertStmt = db.prepare(`
      INSERT INTO projects (id, name, slug, created_at)
      VALUES (?, ?, ?, ?)
    `);
    insertStmt.run(id, data.name.trim(), slug, createdAt);
    const project = {
      id,
      name: data.name.trim(),
      slug,
      created_at: createdAt
    };
    return { success: true, data: project };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to create project";
    return { success: false, error: message };
  }
}
async function getProjects() {
  try {
    const db = getDb();
    const stmt = db.prepare("SELECT id, name, slug, created_at FROM projects ORDER BY created_at DESC");
    const rows = stmt.all();
    return { success: true, data: rows };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to fetch projects";
    return { success: false, error: message };
  }
}
async function getDocumentsByProject(projectId, stage, tag, search) {
  try {
    if (!projectId) {
      return { success: false, error: "Project ID is required" };
    }
    const db = getDb();
    let query = `
      SELECT id, project_id, title, stage, archetype, frontmatter_json, content_md, updated_at
      FROM documents
      WHERE project_id = ?
    `;
    const params = [projectId];
    if (stage) {
      query += ` AND stage = ?`;
      params.push(stage);
    }
    if (tag) {
      const cleanTag = tag.trim().toLowerCase();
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
    const rows = stmt.all(...params);
    const formatted = rows.map(formatDocumentRecord);
    return { success: true, data: formatted };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to fetch documents";
    return { success: false, error: message };
  }
}
async function getProjectTags(projectId) {
  try {
    if (!projectId) {
      return { success: false, error: "Project ID is required" };
    }
    const db = getDb();
    const stmt = db.prepare("SELECT frontmatter_json FROM documents WHERE project_id = ?");
    const rows = stmt.all(projectId);
    const counts = {};
    for (const row of rows) {
      try {
        const parsed = JSON.parse(row.frontmatter_json || "{}");
        if (Array.isArray(parsed.tags)) {
          for (const t of parsed.tags) {
            const clean = String(t).trim().toLowerCase();
            if (clean) {
              counts[clean] = (counts[clean] || 0) + 1;
            }
          }
        }
      } catch {
      }
    }
    const result = Object.entries(counts).map(([tag, count]) => ({ tag, count })).sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag));
    return { success: true, data: result };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to retrieve project tags";
    return { success: false, error: message };
  }
}
async function getDocumentById(id) {
  try {
    if (!id) {
      return { success: false, error: "Document ID is required" };
    }
    const db = getDb();
    const docStmt = db.prepare(`
      SELECT id, project_id, title, stage, archetype, frontmatter_json, content_md, updated_at
      FROM documents
      WHERE id = ?
    `);
    const doc = docStmt.get(id);
    if (!doc) {
      return { success: false, error: `Document not found with ID: ${id}` };
    }
    const attachStmt = db.prepare(`
      SELECT id, document_id, filename, file_path, mime_type, byte_size, created_at
      FROM attachments
      WHERE document_id = ?
      ORDER BY created_at DESC
    `);
    const attachments = attachStmt.all(id);
    const formatted = formatDocumentRecord(doc);
    formatted.attachments = attachments;
    return { success: true, data: formatted };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to retrieve document";
    return { success: false, error: message };
  }
}
async function upsertDocument(data) {
  try {
    if (!data.project_id) {
      return { success: false, error: "project_id is required" };
    }
    if (!data.title && !data.content_md) {
      return { success: false, error: "Document title or content is required" };
    }
    const db = getDb();
    const projStmt = db.prepare("SELECT id FROM projects WHERE id = ?");
    if (!projStmt.get(data.project_id)) {
      return { success: false, error: `Project not found with ID: ${data.project_id}` };
    }
    const content = data.content_md || "";
    const { frontmatter: extractedFrontmatter } = extractFrontmatter(content);
    let explicitFrontmatter = {};
    if (data.frontmatter) {
      explicitFrontmatter = data.frontmatter;
    } else if (data.frontmatter_json) {
      try {
        explicitFrontmatter = JSON.parse(data.frontmatter_json);
      } catch {
        explicitFrontmatter = {};
      }
    }
    const mergedFrontmatter = {
      ...extractedFrontmatter,
      ...explicitFrontmatter
    };
    const finalTitle = data.title?.trim() || (typeof mergedFrontmatter.title === "string" ? mergedFrontmatter.title : "") || "Untitled Document";
    const defaultArchetypeForStage = {
      architecture: "adr",
      development: "api_contract",
      testing: "test_strategy",
      deployment: "release_runbook",
      operations: "incident_playbook"
    };
    const finalArchetype = data.archetype || defaultArchetypeForStage[data.stage] || "general_spec";
    const serializedFrontmatter = JSON.stringify(mergedFrontmatter);
    const updatedAt = (/* @__PURE__ */ new Date()).toISOString();
    const docId = data.id || import_crypto.default.randomUUID();
    const existing = db.prepare("SELECT id FROM documents WHERE id = ?").get(docId);
    if (existing) {
      const updateStmt = db.prepare(`
        UPDATE documents
        SET project_id = ?,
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
          id, project_id, title, stage, archetype, frontmatter_json, content_md, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `);
      insertStmt.run(
        docId,
        data.project_id,
        finalTitle,
        data.stage,
        finalArchetype,
        serializedFrontmatter,
        content,
        updatedAt
      );
    }
    const savedDoc = {
      id: docId,
      project_id: data.project_id,
      title: finalTitle,
      stage: data.stage,
      archetype: finalArchetype,
      frontmatter_json: serializedFrontmatter,
      content_md: content,
      updated_at: updatedAt
    };
    return {
      success: true,
      data: {
        ...savedDoc,
        frontmatter: mergedFrontmatter
      }
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to save document";
    return { success: false, error: message };
  }
}
async function deleteDocument(id) {
  try {
    if (!id) {
      return { success: false, error: "Document ID is required" };
    }
    const db = getDb();
    const stmt = db.prepare("DELETE FROM documents WHERE id = ?");
    const info = stmt.run(id);
    if (info.changes === 0) {
      return { success: false, error: `Document not found with ID: ${id}` };
    }
    return {
      success: true,
      data: { id, deleted: true }
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to delete document";
    return { success: false, error: message };
  }
}

// app/actions/attachments.ts
var import_crypto2 = __toESM(require("crypto"), 1);
var import_fs2 = __toESM(require("fs"), 1);
var import_path2 = __toESM(require("path"), 1);
var MAX_FILE_SIZE = 25 * 1024 * 1024;
var RATE_LIMIT_WINDOW_MS = 60 * 1e3;
var MAX_UPLOADS_PER_WINDOW = 30;
var rateLimitMap = /* @__PURE__ */ new Map();
var cleanupTimer = setInterval(() => {
  const now = Date.now();
  for (const [key, record] of rateLimitMap.entries()) {
    const validTimestamps = record.timestamps.filter((ts) => now - ts < RATE_LIMIT_WINDOW_MS);
    if (validTimestamps.length === 0) {
      rateLimitMap.delete(key);
    } else {
      record.timestamps = validTimestamps;
    }
  }
}, 6e4);
if (typeof cleanupTimer === "object" && "unref" in cleanupTimer) {
  cleanupTimer.unref();
}
function checkRateLimit(clientId = "global_client") {
  const now = Date.now();
  let record = rateLimitMap.get(clientId);
  if (!record) {
    record = { timestamps: [] };
    rateLimitMap.set(clientId, record);
  }
  record.timestamps = record.timestamps.filter((ts) => now - ts < RATE_LIMIT_WINDOW_MS);
  if (record.timestamps.length >= MAX_UPLOADS_PER_WINDOW) {
    const oldestTimestamp = record.timestamps[0];
    const retryAfterMs = RATE_LIMIT_WINDOW_MS - (now - oldestTimestamp);
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds: Math.ceil(retryAfterMs / 1e3)
    };
  }
  record.timestamps.push(now);
  return {
    allowed: true,
    remaining: MAX_UPLOADS_PER_WINDOW - record.timestamps.length,
    retryAfterSeconds: 0
  };
}
function sanitizeFilename(originalName) {
  const cleaned = originalName.replace(/[\x00-\x1f\x80-\x9f]/g, "").trim();
  const ext = import_path2.default.extname(cleaned).toLowerCase().slice(0, 10);
  const base = import_path2.default.basename(cleaned, ext);
  const safeBase = base.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 64) || "file";
  return {
    safeName: safeBase,
    extension: ext
  };
}
function getVaultAssetsDir() {
  const assetsDir = import_path2.default.join(process.cwd(), "public", "vault_assets");
  if (!import_fs2.default.existsSync(assetsDir)) {
    import_fs2.default.mkdirSync(assetsDir, { recursive: true });
  }
  return assetsDir;
}
async function uploadAttachment(formData, clientId) {
  try {
    const rateCheck = checkRateLimit(clientId || "default_uploader");
    if (!rateCheck.allowed) {
      return {
        success: false,
        error: `Upload rate limit reached (${MAX_UPLOADS_PER_WINDOW} files/min). Please wait ${rateCheck.retryAfterSeconds}s before uploading again.`
      };
    }
    const fileEntry = formData.get("file");
    const documentIdEntry = formData.get("document_id") || formData.get("documentId");
    const documentId = typeof documentIdEntry === "string" && documentIdEntry.trim() !== "" ? documentIdEntry.trim() : null;
    if (!fileEntry || !(fileEntry instanceof Blob)) {
      return { success: false, error: 'No valid file provided in FormData (field "file")' };
    }
    const file = fileEntry;
    const originalFilename = file.name || "attachment.bin";
    if (file.size > MAX_FILE_SIZE) {
      return {
        success: false,
        error: `File exceeds maximum allowed size of ${MAX_FILE_SIZE / (1024 * 1024)}MB`
      };
    }
    const { safeName, extension } = sanitizeFilename(originalFilename);
    const uniqueSuffix = `${Date.now()}_${import_crypto2.default.randomBytes(6).toString("hex")}`;
    const uniqueFilename = `${safeName}_${uniqueSuffix}${extension}`;
    const assetsDir = getVaultAssetsDir();
    const destinationPath = import_path2.default.join(assetsDir, uniqueFilename);
    const normalizedDest = import_path2.default.normalize(destinationPath);
    if (!normalizedDest.startsWith(import_path2.default.normalize(assetsDir))) {
      return { success: false, error: "Security violation: invalid file destination path" };
    }
    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    await import_fs2.default.promises.writeFile(normalizedDest, buffer);
    const db = getDb();
    const attachmentId = import_crypto2.default.randomUUID();
    const mimeType = file.type || "application/octet-stream";
    const createdAt = (/* @__PURE__ */ new Date()).toISOString();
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
    const isImage = mimeType.startsWith("image/");
    const markdownTag = isImage ? `![${originalFilename}](${publicUrl})` : `[${originalFilename}](${publicUrl})`;
    const result = {
      id: attachmentId,
      document_id: documentId,
      filename: originalFilename,
      file_path: publicUrl,
      mime_type: mimeType,
      byte_size: file.size,
      url: publicUrl,
      markdown_tag: markdownTag
    };
    return {
      success: true,
      data: result
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to upload attachment";
    return { success: false, error: message };
  }
}
async function getAttachmentsForDocument(documentId) {
  try {
    if (!documentId) {
      return { success: false, error: "Document ID is required" };
    }
    const db = getDb();
    const stmt = db.prepare(`
      SELECT id, document_id, filename, file_path, mime_type, byte_size, created_at
      FROM attachments
      WHERE document_id = ?
      ORDER BY created_at DESC
    `);
    const rows = stmt.all(documentId);
    return { success: true, data: rows };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to fetch attachments";
    return { success: false, error: message };
  }
}
async function deleteAttachment(attachmentId) {
  try {
    if (!attachmentId) {
      return { success: false, error: "Attachment ID is required" };
    }
    const db = getDb();
    const getStmt = db.prepare("SELECT file_path FROM attachments WHERE id = ?");
    const row = getStmt.get(attachmentId);
    if (!row) {
      return { success: false, error: "Attachment not found" };
    }
    const deleteStmt = db.prepare("DELETE FROM attachments WHERE id = ?");
    deleteStmt.run(attachmentId);
    if (row.file_path && row.file_path.startsWith("/vault_assets/")) {
      const filename = import_path2.default.basename(row.file_path);
      const filePath = import_path2.default.join(getVaultAssetsDir(), filename);
      if (import_fs2.default.existsSync(filePath)) {
        await import_fs2.default.promises.unlink(filePath).catch(() => {
        });
      }
    }
    return {
      success: true,
      data: { id: attachmentId, deleted: true }
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to delete attachment";
    return { success: false, error: message };
  }
}

// app/actions/sync.ts
var import_fs3 = __toESM(require("fs"), 1);
var import_path3 = __toESM(require("path"), 1);
async function exportFullVault(sourceDevice = "PC") {
  const db = getDb();
  const projects = db.prepare("SELECT * FROM projects ORDER BY name ASC").all();
  const rawDocs = db.prepare("SELECT * FROM documents ORDER BY updated_at DESC").all();
  const rawAttachments = db.prepare("SELECT * FROM attachments").all();
  const documents = rawDocs.map((doc) => {
    const { frontmatter } = extractFrontmatter(doc.content_md);
    return {
      ...doc,
      frontmatter
    };
  });
  const publicAssetsDir = import_path3.default.join(process.cwd(), "public", "vault_assets");
  const attachmentsWithData = rawAttachments.map((att) => {
    let base64Data;
    try {
      const assetFileName = import_path3.default.basename(att.file_path);
      const diskPath = import_path3.default.join(publicAssetsDir, assetFileName);
      if (import_fs3.default.existsSync(diskPath)) {
        const buffer = import_fs3.default.readFileSync(diskPath);
        base64Data = buffer.toString("base64");
      }
    } catch {
    }
    return {
      ...att,
      data_base64: base64Data
    };
  });
  return {
    vaultVersion: "1.0",
    exportedAt: (/* @__PURE__ */ new Date()).toISOString(),
    sourceDevice,
    projects,
    documents,
    attachments: attachmentsWithData
  };
}
async function importVaultBundle(vaultData) {
  try {
    if (!vaultData || !Array.isArray(vaultData.projects) || !Array.isArray(vaultData.documents)) {
      return { success: false, error: "Invalid vault bundle format" };
    }
    const db = getDb();
    const publicAssetsDir = import_path3.default.join(process.cwd(), "public", "vault_assets");
    if (!import_fs3.default.existsSync(publicAssetsDir)) {
      import_fs3.default.mkdirSync(publicAssetsDir, { recursive: true });
    }
    let projectsImported = 0;
    let documentsImported = 0;
    let attachmentsImported = 0;
    db.transaction(() => {
      const checkProjectStmt = db.prepare("SELECT id FROM projects WHERE id = ?");
      const insertProjectStmt = db.prepare(
        "INSERT INTO projects (id, name, slug, created_at) VALUES (?, ?, ?, ?)"
      );
      const updateProjectStmt = db.prepare(
        "UPDATE projects SET name = ?, slug = ? WHERE id = ?"
      );
      for (const proj of vaultData.projects) {
        if (!proj.id || !proj.name) continue;
        const exists = checkProjectStmt.get(proj.id);
        if (exists) {
          updateProjectStmt.run(proj.name, proj.slug, proj.id);
        } else {
          insertProjectStmt.run(proj.id, proj.name, proj.slug, proj.created_at || (/* @__PURE__ */ new Date()).toISOString());
        }
        projectsImported++;
      }
      const checkDocStmt = db.prepare("SELECT id, updated_at FROM documents WHERE id = ?");
      const insertDocStmt = db.prepare(`
        INSERT INTO documents (id, project_id, title, stage, archetype, frontmatter_json, content_md, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `);
      const updateDocStmt = db.prepare(`
        UPDATE documents
        SET project_id = ?, title = ?, stage = ?, archetype = ?, frontmatter_json = ?, content_md = ?, updated_at = ?
        WHERE id = ?
      `);
      for (const doc of vaultData.documents) {
        if (!doc.id || !doc.project_id || !doc.title) continue;
        const existing = checkDocStmt.get(doc.id);
        const incomingUpdatedAt = doc.updated_at || (/* @__PURE__ */ new Date()).toISOString();
        if (existing) {
          const existingTime = new Date(existing.updated_at).getTime();
          const incomingTime = new Date(incomingUpdatedAt).getTime();
          if (incomingTime >= existingTime) {
            updateDocStmt.run(
              doc.project_id,
              doc.title,
              doc.stage,
              doc.archetype,
              doc.frontmatter_json || "{}",
              doc.content_md || "",
              incomingUpdatedAt,
              doc.id
            );
            documentsImported++;
          }
        } else {
          insertDocStmt.run(
            doc.id,
            doc.project_id,
            doc.title,
            doc.stage,
            doc.archetype,
            doc.frontmatter_json || "{}",
            doc.content_md || "",
            incomingUpdatedAt
          );
          documentsImported++;
        }
      }
      const checkAttStmt = db.prepare("SELECT id FROM attachments WHERE id = ?");
      const insertAttStmt = db.prepare(`
        INSERT INTO attachments (id, document_id, filename, file_path, mime_type, byte_size, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?)
      `);
      if (Array.isArray(vaultData.attachments)) {
        for (const att of vaultData.attachments) {
          if (!att.id || !att.filename) continue;
          if (att.data_base64) {
            try {
              const buffer = Buffer.from(att.data_base64, "base64");
              const filename = import_path3.default.basename(att.file_path || att.filename);
              const targetPath = import_path3.default.join(publicAssetsDir, filename);
              import_fs3.default.writeFileSync(targetPath, buffer);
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
              att.created_at || (/* @__PURE__ */ new Date()).toISOString()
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
        attachmentsImported
      }
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Import failed";
    return { success: false, error: message };
  }
}
async function processSyncPush(payload) {
  return importVaultBundle({
    vaultVersion: "1.0",
    exportedAt: (/* @__PURE__ */ new Date()).toISOString(),
    sourceDevice: "Mobile Client (Push)",
    projects: payload.projects || [],
    documents: (payload.documents || []).map((d) => ({
      ...d,
      frontmatter: extractFrontmatter(d.content_md).frontmatter
    })),
    attachments: payload.attachments || []
  });
}
async function getSyncPull(sinceTimestamp) {
  try {
    const db = getDb();
    let documents;
    if (sinceTimestamp) {
      const docs = db.prepare("SELECT * FROM documents WHERE updated_at > ? ORDER BY updated_at DESC").all(sinceTimestamp);
      documents = docs.map((doc) => ({
        ...doc,
        frontmatter: extractFrontmatter(doc.content_md).frontmatter
      }));
    } else {
      const docs = db.prepare("SELECT * FROM documents ORDER BY updated_at DESC").all();
      documents = docs.map((doc) => ({
        ...doc,
        frontmatter: extractFrontmatter(doc.content_md).frontmatter
      }));
    }
    const projects = db.prepare("SELECT * FROM projects ORDER BY name ASC").all();
    return {
      success: true,
      data: {
        lastSyncTimestamp: (/* @__PURE__ */ new Date()).toISOString(),
        projects,
        documents
      }
    };
  } catch (err) {
    const message = err instanceof Error ? err.message : "Sync pull failed";
    return { success: false, error: message };
  }
}

// server.ts
var upload = (0, import_multer.default)({
  storage: import_multer.default.memoryStorage(),
  limits: { fileSize: 25 * 1024 * 1024 }
  // 25 MB
});
async function seedDefaultDataIfEmpty() {
  try {
    const existing = await getProjects();
    if (existing.success && existing.data && existing.data.length > 0) {
      return;
    }
    console.log("Seeding initial DevDoc Vault demo project and documents...");
    const projRes = await createProject({
      name: "Nexus Core Platform",
      slug: "nexus-core-platform"
    });
    if (!projRes.success || !projRes.data) return;
    const projId = projRes.data.id;
    await upsertDocument({
      project_id: projId,
      title: "ADR-001: SQLite WAL Local Persistence & In-Memory Event Bus",
      stage: "architecture",
      archetype: "adr",
      content_md: `---
title: ADR-001: SQLite WAL Local Persistence & In-Memory Event Bus
status: approved
tags: [database, performance, wal, storage]
version: "1.2.0"
date: "2026-09-16"
authors: [Lead Architect, Staff Security Engineer]
---

# Context & Problem Statement
DevDoc Vault requires a resilient, zero-latency local documentation storage engine that functions offline-first without requiring managed cloud DB infrastructure for development environments.

## Decision
Adopt **better-sqlite3** with Write-Ahead Logging (WAL) and \`NORMAL\` synchronous mode.

### Architectural Flowchart

\`\`\`mermaid
graph TD
    Client[Web Browser App Router] -->|HTTP / JSON| ServerAction[Next.js Server Actions]
    ServerAction -->|Prepared Statements| Engine[(better-sqlite3 WAL)]
    ServerAction -->|Binary Stream| AssetStore[./public/vault_assets]
    Engine -.->|Sync Read| SnapshotCache[In-Memory Cache]
\`\`\`

## Consequences & Mitigations
- **Pros:** 10x read performance, zero external daemon requirements, deterministic ACID transactions.
- **Cons:** Single-writer concurrency model. Mitigated with \`busy_timeout = 5000ms\`.
`
    });
    await upsertDocument({
      project_id: projId,
      title: "API Contracts & Environment Configurations",
      stage: "development",
      archetype: "api_contract",
      content_md: `---
title: API Contracts & Environment Configurations
status: approved
tags: [api, rest, env, security]
version: "2.1.0"
---

# Microservices API & Sensitive Secrets

Inspect the environment variables below. Values are masked by default to prevent shoulder surfing or recording leaks.

\`\`\`env
# Database Credentials
VAULT_DB_PATH=/data/vault.db
SQLITE_CACHE_SIZE=64MB

# Auth & Cryptographic Keys
VAULT_JWT_SECRET=super_secret_production_hmac_key_98234190
API_ENCRYPTION_KEY=aes256_gcm_991823749812739487123984

# Telemetry & Endpoints
PORT=3000
METRICS_ENDPOINT=https://telemetry.internal.vault/v1/metrics
\`\`\`

## Endpoint Summary
- \`POST /api/documents\` - Create or update document specification.
- \`POST /api/attachments\` - Upload binary artifact up to 25MB.
`
    });
    await upsertDocument({
      project_id: projId,
      title: "QA Verification & Load Testing Strategy",
      stage: "testing",
      archetype: "test_strategy",
      content_md: `---
title: QA Verification & Load Testing Strategy
status: in_review
tags: [qa, testing, e2e, stress]
version: "1.0.1"
---

# Quality Assurance Plan

### Automated Test Matrix
1. **Unit Tests**: Parameterized SQL queries against SQLite in-memory test database.
2. **Integration Tests**: File attachment uploads with MIME type detection and path traversal sanitization.
3. **Stress Testing**: 50 concurrent writers testing SQLite WAL busy timeouts.

\`\`\`mermaid
sequenceDiagram
    participant QA as QA Runner
    participant Svc as Document Service
    participant DB as SQLite DB
    QA->>Svc: Upsert 100 docs/sec
    Svc->>DB: BEGIN IMMEDIATE TRANSACTION
    DB-->>Svc: WAL Frame Written
    Svc-->>QA: 200 OK (p99 < 8ms)
\`\`\`
`
    });
    await upsertDocument({
      project_id: projId,
      title: "Production Zero-Downtime Release Runbook",
      stage: "deployment",
      archetype: "release_runbook",
      content_md: `---
title: Production Zero-Downtime Release Runbook
status: approved
tags: [runbook, deployment, devops, checklist]
version: "3.0.0"
---

# Pre-Flight Deployment Checklist

Ensure all checks pass before cutting traffic to the new revision:

- [x] Verify database migrations are backward-compatible and idempotent
- [x] Pre-warm asset directories (\`./public/vault_assets\`)
- [ ] Execute smoke test suite against staging canary
- [ ] Confirm read replica sync lag is under 100ms
- [ ] Switch traffic weighting to 100% on new container cluster
- [ ] Archive deployment logs in telemetry vault

\`\`\`mermaid
stateDiagram-v2
    [*] --> CanaryDeploy: 5% Traffic
    CanaryDeploy --> Validation: Health Checks Pass
    Validation --> FullCutover: 100% Traffic
    Validation --> Rollback: Latency Spike > 250ms
    FullCutover --> [*]
    Rollback --> [*]
\`\`\`
`
    });
    await upsertDocument({
      project_id: projId,
      title: "Severity-1 Incident Triage & Recovery Playbook",
      stage: "operations",
      archetype: "incident_playbook",
      content_md: `---
title: Severity-1 Incident Triage & Recovery Playbook
status: approved
tags: [incident, s1, oncall, playbook]
version: "2.0.0"
---

# Incident Command Escalation

Follow the step-by-step triage protocol during active service disruptions:

### Phase 1: Assessment (0-5m)
- [ ] Declare Incident Commander and initiate war room
- [ ] Post public status page notification "Investigating degraded performance"
- [ ] Isolate degraded worker instances from load balancer pool

### Phase 2: Mitigation & Recovery
- [ ] Review recent deployments within the last 4 hours
- [ ] If storage volume latency > 500ms, failover to secondary volume replica
- [ ] Verify error rate dropped below 0.05% for 10 consecutive minutes
`
    });
    console.log("Seeding completed successfully.");
  } catch (err) {
    console.error("Error seeding initial data:", err);
  }
}
async function startServer() {
  const app = (0, import_express.default)();
  const PORT = 3e3;
  getDb();
  await seedDefaultDataIfEmpty();
  app.use((req, res, next) => {
    res.header("Access-Control-Allow-Origin", "*");
    res.header("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS");
    res.header("Access-Control-Allow-Headers", "Origin, X-Requested-With, Content-Type, Accept, Authorization");
    if (req.method === "OPTIONS") {
      return res.sendStatus(200);
    }
    next();
  });
  app.use(import_express.default.json({ limit: "50mb" }));
  app.use(import_express.default.urlencoded({ extended: true, limit: "50mb" }));
  function getNetworkIps() {
    const interfaces = import_os.default.networkInterfaces();
    const ips = [];
    for (const name of Object.keys(interfaces)) {
      for (const iface of interfaces[name] || []) {
        if (iface.family === "IPv4" && !iface.internal) {
          ips.push(iface.address);
        }
      }
    }
    return ips;
  }
  const publicAssetsDir = import_path4.default.join(process.cwd(), "public", "vault_assets");
  if (!import_fs4.default.existsSync(publicAssetsDir)) {
    import_fs4.default.mkdirSync(publicAssetsDir, { recursive: true });
  }
  app.use("/vault_assets", import_express.default.static(publicAssetsDir));
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok", time: (/* @__PURE__ */ new Date()).toISOString() });
  });
  app.get("/api/network-info", (req, res) => {
    const ips = getNetworkIps();
    res.json({
      success: true,
      port: PORT,
      primaryIp: ips[0] || "localhost",
      allIps: ips,
      urls: {
        local: `http://localhost:${PORT}`,
        network: ips.length > 0 ? `http://${ips[0]}:${PORT}` : `http://localhost:${PORT}`
      }
    });
  });
  app.get("/api/vault/export", async (req, res) => {
    try {
      const data = await exportFullVault("PC SQLite Server");
      res.setHeader("Content-Type", "application/json");
      res.setHeader(
        "Content-Disposition",
        `attachment; filename="devdoc-vault-backup-${(/* @__PURE__ */ new Date()).toISOString().slice(0, 10)}.json"`
      );
      res.send(JSON.stringify(data, null, 2));
    } catch (err) {
      const message = err instanceof Error ? err.message : "Export failed";
      res.status(500).json({ success: false, error: message });
    }
  });
  app.post("/api/vault/import", async (req, res) => {
    const result = await importVaultBundle(req.body);
    res.status(result.success ? 200 : 400).json(result);
  });
  app.post("/api/sync/push", async (req, res) => {
    const result = await processSyncPush(req.body);
    res.status(result.success ? 200 : 400).json(result);
  });
  app.get("/api/sync/pull", async (req, res) => {
    const since = req.query.since;
    const result = await getSyncPull(since);
    res.status(result.success ? 200 : 500).json(result);
  });
  app.get("/api/projects", async (req, res) => {
    const result = await getProjects();
    res.status(result.success ? 200 : 500).json(result);
  });
  app.post("/api/projects", async (req, res) => {
    const result = await createProject(req.body);
    res.status(result.success ? 201 : 400).json(result);
  });
  app.get("/api/projects/:projectId/documents", async (req, res) => {
    const { projectId } = req.params;
    const stage = req.query.stage;
    const tag = req.query.tag;
    const search = req.query.search;
    const result = await getDocumentsByProject(projectId, stage, tag, search);
    res.status(result.success ? 200 : 500).json(result);
  });
  app.get("/api/projects/:projectId/tags", async (req, res) => {
    const { projectId } = req.params;
    const result = await getProjectTags(projectId);
    res.status(result.success ? 200 : 500).json(result);
  });
  app.get("/api/documents/:id", async (req, res) => {
    const { id } = req.params;
    const result = await getDocumentById(id);
    res.status(result.success ? 200 : 404).json(result);
  });
  app.post("/api/documents", async (req, res) => {
    const result = await upsertDocument(req.body);
    res.status(result.success ? 200 : 400).json(result);
  });
  app.delete("/api/documents/:id", async (req, res) => {
    const { id } = req.params;
    const result = await deleteDocument(id);
    res.status(result.success ? 200 : 404).json(result);
  });
  app.post("/api/attachments", upload.single("file"), async (req, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({ success: false, error: "No file uploaded" });
      }
      const blob = new Blob([req.file.buffer], { type: req.file.mimetype });
      const file = new File([blob], req.file.originalname, { type: req.file.mimetype });
      const formData = new FormData();
      formData.append("file", file);
      if (req.body.document_id) {
        formData.append("document_id", req.body.document_id);
      }
      const clientIp = req.headers["x-forwarded-for"] || req.socket.remoteAddress || "client";
      const result = await uploadAttachment(formData, clientIp);
      res.status(result.success ? 201 : 400).json(result);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Upload failed";
      res.status(500).json({ success: false, error: message });
    }
  });
  app.get("/api/documents/:documentId/attachments", async (req, res) => {
    const { documentId } = req.params;
    const result = await getAttachmentsForDocument(documentId);
    res.status(result.success ? 200 : 500).json(result);
  });
  app.delete("/api/attachments/:id", async (req, res) => {
    const { id } = req.params;
    const result = await deleteAttachment(id);
    res.status(result.success ? 200 : 404).json(result);
  });
  if (process.env.NODE_ENV !== "production") {
    const vite = await (0, import_vite.createServer)({
      server: { middlewareMode: true },
      appType: "spa"
    });
    app.use(vite.middlewares);
  } else {
    const distPath = import_path4.default.join(process.cwd(), "dist");
    app.use(import_express.default.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(import_path4.default.join(distPath, "index.html"));
    });
  }
  app.listen(PORT, "0.0.0.0", () => {
    const ips = getNetworkIps();
    console.log(`
======================================================`);
    console.log(`\u{1F680} [DevDoc Vault] Server listening on:`);
    console.log(`\u{1F4BB} Local (Mac):    http://localhost:${PORT}`);
    if (ips.length > 0) {
      console.log(`\u{1F4F1} Mobile (Phone): http://${ips[0]}:${PORT}`);
      console.log(`   (Enter http://${ips[0]}:${PORT} on mobile or in the APK settings)`);
    }
    console.log(`======================================================
`);
  });
}
startServer();
//# sourceMappingURL=server.cjs.map
