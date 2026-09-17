import Database from 'better-sqlite3';
import fs from 'fs';
import path from 'path';

/**
 * Global database singleton instance to prevent duplicate connections in dev/reloads.
 */
let dbInstance: Database.Database | null = null;

/**
 * Resolves the SQLite database file path.
 * Defaults to `<workspace_root>/data/vault.db` or process.env.VAULT_DB_PATH.
 */
export function getDatabasePath(): string {
  if (process.env.VAULT_DB_PATH) {
    return process.env.VAULT_DB_PATH;
  }
  const dataDir = path.join(process.cwd(), 'data');
  return path.join(dataDir, 'vault.db');
}

/**
 * Idempotent schema migrations.
 * Creates the required tables (projects, documents, attachments) and performance indexes.
 */
export function runMigrations(db: Database.Database): void {
  // Execute transactional DDL batch
  db.transaction(() => {
    // 1. Projects table
    db.exec(`
      CREATE TABLE IF NOT EXISTS projects (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        slug TEXT UNIQUE NOT NULL,
        created_at TEXT NOT NULL
      );
    `);

    // 2. Documents table with foreign key to projects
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

    // 3. Attachments table with foreign key to documents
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

    // Indexes for fast querying & join performance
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

/**
 * Initializes and returns the better-sqlite3 database connection.
 * Configures:
 * - WAL (Write-Ahead Logging) mode for high-concurrency read/write throughput
 * - Foreign key constraint enforcement
 * - NORMAL synchronous mode for optimal balance of safety and performance
 * - Idempotent schema migrations on initial boot
 */
export function getDb(): Database.Database {
  if (dbInstance) {
    return dbInstance;
  }

  const dbPath = getDatabasePath();
  const dbDir = path.dirname(dbPath);

  // Ensure storage directory exists
  if (!fs.existsSync(dbDir)) {
    fs.mkdirSync(dbDir, { recursive: true });
  }

  // Initialize SQLite connection
  const db = new Database(dbPath, {
    // verbose: process.env.NODE_ENV === 'development' ? console.log : undefined
  });

  // Enable WAL mode & foreign keys
  db.pragma('journal_mode = WAL');
  db.pragma('foreign_keys = ON');
  db.pragma('synchronous = NORMAL');
  db.pragma('busy_timeout = 5000');

  // Execute idempotent schema migrations
  runMigrations(db);

  dbInstance = db;
  return dbInstance;
}

/**
 * Explicit helper to close the database connection (for tests or graceful shutdown)
 */
export function closeDb(): void {
  if (dbInstance) {
    try {
      dbInstance.close();
    } catch {
      // Ignored if already closed
    }
    dbInstance = null;
  }
}

export default getDb;
