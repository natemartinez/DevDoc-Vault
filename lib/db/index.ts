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
  // Ensure folders table exists first so documents foreign key reference is valid
  db.exec(`
    CREATE TABLE IF NOT EXISTS folders (
      id TEXT PRIMARY KEY,
      project_id TEXT NOT NULL,
      name TEXT NOT NULL,
      stage TEXT NOT NULL DEFAULT 'architecture' CHECK(stage IN ('architecture', 'development', 'testing', 'deployment', 'operations', 'backlog', 'notes')),
      created_at TEXT NOT NULL,
      FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE
    );
  `);

  // Check if documents table exists and needs stage CHECK constraint migration for backlog & notes
  const docTableSql = db.prepare("SELECT sql FROM sqlite_master WHERE type='table' AND name='documents'").get() as { sql: string } | undefined;
  if (docTableSql && docTableSql.sql && !docTableSql.sql.includes('backlog')) {
    const docCols = db.prepare("PRAGMA table_info(documents)").all() as { name: string }[];
    const hasFolderId = docCols.some((col) => col.name === 'folder_id');
    const folderIdExpr = hasFolderId ? 'folder_id' : 'NULL AS folder_id';

    db.pragma('foreign_keys = OFF');
    db.transaction(() => {
      db.exec(`
        DROP TABLE IF EXISTS documents_migrated;
        CREATE TABLE documents_migrated (
          id TEXT PRIMARY KEY,
          project_id TEXT NOT NULL,
          folder_id TEXT,
          title TEXT NOT NULL,
          stage TEXT NOT NULL CHECK(stage IN ('architecture', 'development', 'testing', 'deployment', 'operations', 'backlog', 'notes')),
          archetype TEXT NOT NULL,
          frontmatter_json TEXT NOT NULL DEFAULT '{}',
          content_md TEXT NOT NULL DEFAULT '',
          updated_at TEXT NOT NULL,
          FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE,
          FOREIGN KEY (folder_id) REFERENCES folders(id) ON DELETE SET NULL
        );
        INSERT INTO documents_migrated (id, project_id, folder_id, title, stage, archetype, frontmatter_json, content_md, updated_at)
        SELECT id, project_id, ${folderIdExpr}, title, stage, archetype, frontmatter_json, content_md, updated_at FROM documents;
        DROP TABLE documents;
        ALTER TABLE documents_migrated RENAME TO documents;
      `);
    })();
    db.pragma('foreign_keys = ON');
  }

  // Execute transactional DDL batch
  db.transaction(() => {
    // 1. Projects table
    db.exec(`
      CREATE TABLE IF NOT EXISTS projects (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        slug TEXT UNIQUE NOT NULL,
        description TEXT DEFAULT '',
        category TEXT DEFAULT 'active' CHECK(category IN ('active', 'backlog', 'notes')),
        created_at TEXT NOT NULL
      );
    `);

    // Ensure description & category columns exist for existing databases
    const projectColumns = db.prepare("PRAGMA table_info(projects)").all() as { name: string }[];
    if (!projectColumns.some((col) => col.name === 'description')) {
      db.exec("ALTER TABLE projects ADD COLUMN description TEXT DEFAULT ''");
    }
    if (!projectColumns.some((col) => col.name === 'category')) {
      db.exec("ALTER TABLE projects ADD COLUMN category TEXT DEFAULT 'active' CHECK(category IN ('active', 'backlog', 'notes'))");
    }

    // 2. Folders table with foreign key to projects
    db.exec(`
      CREATE TABLE IF NOT EXISTS folders (
        id TEXT PRIMARY KEY,
        project_id TEXT NOT NULL,
        name TEXT NOT NULL,
        stage TEXT NOT NULL DEFAULT 'architecture' CHECK(stage IN ('architecture', 'development', 'testing', 'deployment', 'operations', 'backlog', 'notes')),
        created_at TEXT NOT NULL,
        FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE
      );
    `);

    // Ensure stage column exists for existing databases and backfill from contained documents
    const folderColumns = db.prepare("PRAGMA table_info(folders)").all() as { name: string }[];
    const folderStageAdded = !folderColumns.some((col) => col.name === 'stage');
    if (folderStageAdded) {
      db.exec("ALTER TABLE folders ADD COLUMN stage TEXT NOT NULL DEFAULT 'architecture' CHECK(stage IN ('architecture', 'development', 'testing', 'deployment', 'operations', 'backlog', 'notes'))");
    }

    // 3. Documents table with foreign key to projects and folders
    db.exec(`
      CREATE TABLE IF NOT EXISTS documents (
        id TEXT PRIMARY KEY,
        project_id TEXT NOT NULL,
        folder_id TEXT,
        title TEXT NOT NULL,
        stage TEXT NOT NULL CHECK(stage IN ('architecture', 'development', 'testing', 'deployment', 'operations', 'backlog', 'notes')),
        archetype TEXT NOT NULL,
        frontmatter_json TEXT NOT NULL DEFAULT '{}',
        content_md TEXT NOT NULL DEFAULT '',
        updated_at TEXT NOT NULL,
        FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE,
        FOREIGN KEY (folder_id) REFERENCES folders(id) ON DELETE SET NULL
      );
    `);

    // Ensure folder_id column exists for existing databases
    const documentColumns = db.prepare("PRAGMA table_info(documents)").all() as { name: string }[];
    if (!documentColumns.some((col) => col.name === 'folder_id')) {
      db.exec("ALTER TABLE documents ADD COLUMN folder_id TEXT REFERENCES folders(id) ON DELETE SET NULL");
    }

    // Backfill folder stages from their contained documents once the stage column is introduced
    if (folderStageAdded) {
      db.exec(`
        UPDATE folders
        SET stage = COALESCE(
          (SELECT d.stage FROM documents d WHERE d.folder_id = folders.id ORDER BY d.updated_at DESC LIMIT 1),
          'architecture'
        );
      `);
    }

    // 4. Attachments table with foreign key to documents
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

    // 5. Todos table for standalone project & folder/component tasks
    db.exec(`
      CREATE TABLE IF NOT EXISTS todos (
        id TEXT PRIMARY KEY,
        project_id TEXT NOT NULL,
        folder_id TEXT,
        document_id TEXT,
        text TEXT NOT NULL,
        completed INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE,
        FOREIGN KEY (folder_id) REFERENCES folders(id) ON DELETE SET NULL,
        FOREIGN KEY (document_id) REFERENCES documents(id) ON DELETE SET NULL
      );
    `);

    // 6. Archives table for hidden To-Do tasks and checklists
    db.exec(`
      CREATE TABLE IF NOT EXISTS archives (
        id TEXT PRIMARY KEY,
        project_id TEXT NOT NULL,
        document_id TEXT,
        folder_id TEXT,
        section_title TEXT,
        scope TEXT NOT NULL CHECK(scope IN ('task', 'checklist')),
        target_id TEXT NOT NULL,
        text TEXT,
        archived_at TEXT NOT NULL,
        FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE,
        FOREIGN KEY (document_id) REFERENCES documents(id) ON DELETE CASCADE,
        FOREIGN KEY (folder_id) REFERENCES folders(id) ON DELETE SET NULL
      );
    `);

    // Indexes for fast querying & join performance
    db.exec(`
      CREATE INDEX IF NOT EXISTS idx_projects_slug ON projects(slug);
      CREATE INDEX IF NOT EXISTS idx_projects_category ON projects(category);
      CREATE INDEX IF NOT EXISTS idx_folders_project_id ON folders(project_id);
      CREATE INDEX IF NOT EXISTS idx_documents_project_id ON documents(project_id);
      CREATE INDEX IF NOT EXISTS idx_documents_folder_id ON documents(folder_id);
      CREATE INDEX IF NOT EXISTS idx_documents_stage ON documents(stage);
      CREATE INDEX IF NOT EXISTS idx_documents_project_stage ON documents(project_id, stage);
      CREATE INDEX IF NOT EXISTS idx_documents_updated_at ON documents(updated_at DESC);
      CREATE INDEX IF NOT EXISTS idx_attachments_document_id ON attachments(document_id);
      CREATE INDEX IF NOT EXISTS idx_todos_project_id ON todos(project_id);
      CREATE INDEX IF NOT EXISTS idx_todos_folder_id ON todos(folder_id);
      CREATE INDEX IF NOT EXISTS idx_todos_document_id ON todos(document_id);
      CREATE INDEX IF NOT EXISTS idx_archives_project_id ON archives(project_id);
      CREATE INDEX IF NOT EXISTS idx_archives_document_id ON archives(document_id);
      CREATE UNIQUE INDEX IF NOT EXISTS idx_archives_unique_target
        ON archives(project_id, scope, target_id);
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
