import 'dotenv/config';

// Validate Node version early to prevent native addon segmentation faults on Node < 22
const majorVersion = parseInt(process.versions.node.split('.')[0], 10);
if (majorVersion < 22) {
  console.error(`\n❌ [Error] DevDoc Vault requires Node.js >= 22 (better-sqlite3 v13 requires Node 22+). Current version: ${process.version}. Please run 'nvm use 24'.\n`);
  process.exit(1);
}

import express from 'express';
import path from 'path';
import fs from 'fs';
import os from 'os';
import multer from 'multer';
import { createServer as createViteServer } from 'vite';
import { getDb } from './lib/db';
import {
  createProject,
  getProjects,
  renameProject,
  deleteProject,
  createFolder,
  getFoldersByProject,
  renameFolder,
  deleteFolder,
  getDocumentsByProject,
  getDocumentById,
  upsertDocument,
  deleteDocument,
  getProjectTags,
} from './app/actions/documents';
import {
  uploadAttachment,
  getAttachmentsForDocument,
  deleteAttachment,
} from './app/actions/attachments';
import {
  getTodosByProject,
  createTodo,
  updateTodo,
  deleteTodo,
} from './app/actions/todos';
import {
  getArchivesByProject,
  createArchive,
  createArchives,
  deleteArchive,
} from './app/actions/archives';
import {
  exportFullVault,
  importVaultBundle,
  processSyncPush,
  getSyncPull,
} from './app/actions/sync';
import type { LifecycleStage } from './types/vault';

// Multer memory storage for server action consumption
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 25 * 1024 * 1024 }, // 25 MB
});

/**
 * Seeds initial demo project and documents if the database is empty
 */
async function seedDefaultDataIfEmpty() {
  try {
    const existing = await getProjects();
    if (existing.success && existing.data && existing.data.length > 0) {
      return;
    }

    console.log('Seeding initial DevDoc Vault demo project and documents...');
    const projRes = await createProject({
      name: 'Nexus Core Platform',
      slug: 'nexus-core-platform',
    });

    if (!projRes.success || !projRes.data) return;
    const projId = projRes.data.id;

    // 1. Architecture: ADR-001
    await upsertDocument({
      project_id: projId,
      title: 'ADR-001: SQLite WAL Local Persistence & In-Memory Event Bus',
      stage: 'architecture',
      archetype: 'adr',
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
`,
    });

    // 2. Development: API Contracts & Config
    await upsertDocument({
      project_id: projId,
      title: 'API Contracts & Environment Configurations',
      stage: 'development',
      archetype: 'api_contract',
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
`,
    });

    // 3. Testing: QA Verification
    await upsertDocument({
      project_id: projId,
      title: 'QA Verification & Load Testing Strategy',
      stage: 'testing',
      archetype: 'test_strategy',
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
`,
    });

    // 4. Deployment: Release Runbook
    await upsertDocument({
      project_id: projId,
      title: 'Production Zero-Downtime Release Runbook',
      stage: 'deployment',
      archetype: 'release_runbook',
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
`,
    });

    // 5. Operations: Incident Triage Playbook
    await upsertDocument({
      project_id: projId,
      title: 'Severity-1 Incident Triage & Recovery Playbook',
      stage: 'operations',
      archetype: 'incident_playbook',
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
`,
    });

    console.log('Seeding completed successfully.');
  } catch (err) {
    console.error('Error seeding initial data:', err);
  }
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  // Initialize DB and ensure tables exist
  getDb();
  await seedDefaultDataIfEmpty();

  // CORS middleware for mobile devices and APK WebView
  app.use((req, res, next) => {
    res.header('Access-Control-Allow-Origin', '*');
    res.header('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS');
    res.header('Access-Control-Allow-Headers', 'Origin, X-Requested-With, Content-Type, Accept, Authorization');
    if (req.method === 'OPTIONS') {
      return res.sendStatus(200);
    }
    next();
  });

  // Basic middleware
  app.use(express.json({ limit: '50mb' }));
  app.use(express.urlencoded({ extended: true, limit: '50mb' }));

  // Helper to discover LAN IPv4 addresses
  function getNetworkIps(): string[] {
    const interfaces = os.networkInterfaces();
    const ips: string[] = [];
    for (const name of Object.keys(interfaces)) {
      for (const iface of interfaces[name] || []) {
        if (iface.family === 'IPv4' && !iface.internal) {
          ips.push(iface.address);
        }
      }
    }
    return ips;
  }

  // Static serving of vault assets
  const publicAssetsDir = path.join(process.cwd(), 'public', 'vault_assets');
  if (!fs.existsSync(publicAssetsDir)) {
    fs.mkdirSync(publicAssetsDir, { recursive: true });
  }
  app.use('/vault_assets', express.static(publicAssetsDir));

  // Direct APK Download route for mobile devices
  app.get(['/download/apk', '/DevDocVault.apk'], (req, res) => {
    const apkPath = path.join(process.cwd(), 'DevDocVault.apk');
    if (fs.existsSync(apkPath)) {
      res.setHeader('Content-Type', 'application/vnd.android.package-archive');
      res.setHeader('Content-Disposition', 'attachment; filename="DevDocVault.apk"');
      res.sendFile(apkPath);
    } else {
      res.status(404).send('DevDocVault.apk not found. Please run npm run build:apk:docker first.');
    }
  });

  // Health check
  app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', time: new Date().toISOString() });
  });

  // Network info for mobile connectivity
  app.get('/api/network-info', (req, res) => {
    const ips = getNetworkIps();
    res.json({
      success: true,
      port: PORT,
      primaryIp: ips[0] || 'localhost',
      allIps: ips,
      urls: {
        local: `http://localhost:${PORT}`,
        network: ips.length > 0 ? `http://${ips[0]}:${PORT}` : `http://localhost:${PORT}`,
      },
    });
  });

  // Vault Full Export (Mobile -> PC / PC -> Mobile bundle)
  app.get('/api/vault/export', async (req, res) => {
    try {
      const data = await exportFullVault('PC SQLite Server');
      res.setHeader('Content-Type', 'application/json');
      res.setHeader(
        'Content-Disposition',
        `attachment; filename="devdoc-vault-backup-${new Date().toISOString().slice(0, 10)}.json"`
      );
      res.send(JSON.stringify(data, null, 2));
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Export failed';
      res.status(500).json({ success: false, error: message });
    }
  });

  // Vault Full Import (Merge projects, documents, and base64 attachments)
  app.post('/api/vault/import', async (req, res) => {
    const result = await importVaultBundle(req.body);
    res.status(result.success ? 200 : 400).json(result);
  });

  // Delta Sync: Push changes from mobile client to PC SQLite
  app.post('/api/sync/push', async (req, res) => {
    const result = await processSyncPush(req.body);
    res.status(result.success ? 200 : 400).json(result);
  });

  // Delta Sync: Pull updates from PC SQLite to mobile client
  app.get('/api/sync/pull', async (req, res) => {
    const since = req.query.since as string | undefined;
    const result = await getSyncPull(since);
    res.status(result.success ? 200 : 500).json(result);
  });

  // Projects
  app.get('/api/projects', async (req, res) => {
    const result = await getProjects();
    res.status(result.success ? 200 : 500).json(result);
  });

  app.post('/api/projects', async (req, res) => {
    const result = await createProject(req.body);
    res.status(result.success ? 201 : 400).json(result);
  });

  app.patch('/api/projects/:id', async (req, res) => {
    const { id } = req.params;
    const { name, description, category } = req.body;
    const result = await renameProject(id, name, description, category);
    res.status(result.success ? 200 : 400).json(result);
  });

  app.delete('/api/projects/:id', async (req, res) => {
    const { id } = req.params;
    const result = await deleteProject(id);
    res.status(result.success ? 200 : 404).json(result);
  });

  // Folders
  app.get('/api/projects/:projectId/folders', async (req, res) => {
    const { projectId } = req.params;
    const result = await getFoldersByProject(projectId);
    res.status(result.success ? 200 : 500).json(result);
  });

  app.post('/api/projects/:projectId/folders', async (req, res) => {
    const { projectId } = req.params;
    const { name, stage } = req.body;
    const result = await createFolder({ project_id: projectId, name, stage });
    res.status(result.success ? 201 : 400).json(result);
  });

  app.patch('/api/folders/:id', async (req, res) => {
    const { id } = req.params;
    const { name, stage } = req.body;
    const result = await renameFolder(id, name, stage);
    res.status(result.success ? 200 : 400).json(result);
  });

  app.delete('/api/folders/:id', async (req, res) => {
    const { id } = req.params;
    const result = await deleteFolder(id);
    res.status(result.success ? 200 : 404).json(result);
  });

  // Documents
  app.get('/api/projects/:projectId/documents', async (req, res) => {
    const { projectId } = req.params;
    const stage = req.query.stage as LifecycleStage | undefined;
    const tag = req.query.tag as string | undefined;
    const search = req.query.search as string | undefined;
    const result = await getDocumentsByProject(projectId, stage, tag, search);
    res.status(result.success ? 200 : 500).json(result);
  });

  // Project Tags summary
  app.get('/api/projects/:projectId/tags', async (req, res) => {
    const { projectId } = req.params;
    const result = await getProjectTags(projectId);
    res.status(result.success ? 200 : 500).json(result);
  });

  app.get('/api/documents/:id', async (req, res) => {
    const { id } = req.params;
    const result = await getDocumentById(id);
    res.status(result.success ? 200 : 404).json(result);
  });

  app.post('/api/documents', async (req, res) => {
    const result = await upsertDocument(req.body);
    res.status(result.success ? 200 : 400).json(result);
  });

  app.delete('/api/documents/:id', async (req, res) => {
    const { id } = req.params;
    const result = await deleteDocument(id);
    res.status(result.success ? 200 : 404).json(result);
  });

  // Attachments
  app.post('/api/attachments', upload.single('file'), async (req, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({ success: false, error: 'No file uploaded' });
      }

      // Reconstruct FormData for the action
      const blob = new Blob([req.file.buffer], { type: req.file.mimetype });
      const file = new File([blob], req.file.originalname, { type: req.file.mimetype });

      const formData = new FormData();
      formData.append('file', file);
      if (req.body.document_id) {
        formData.append('document_id', req.body.document_id);
      }

      const clientIp = (req.headers['x-forwarded-for'] as string) || req.socket.remoteAddress || 'client';
      const result = await uploadAttachment(formData, clientIp);
      res.status(result.success ? 201 : 400).json(result);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : 'Upload failed';
      res.status(500).json({ success: false, error: message });
    }
  });

  app.get('/api/documents/:documentId/attachments', async (req, res) => {
    const { documentId } = req.params;
    const result = await getAttachmentsForDocument(documentId);
    res.status(result.success ? 200 : 500).json(result);
  });

  app.delete('/api/attachments/:id', async (req, res) => {
    const { id } = req.params;
    const result = await deleteAttachment(id);
    res.status(result.success ? 200 : 404).json(result);
  });

  // Standalone Project & Component Todos
  app.get('/api/projects/:projectId/todos', async (req, res) => {
    const { projectId } = req.params;
    const result = await getTodosByProject(projectId);
    res.status(result.success ? 200 : 500).json(result);
  });

  app.post('/api/todos', async (req, res) => {
    const result = await createTodo(req.body);
    res.status(result.success ? 201 : 400).json(result);
  });

  app.patch('/api/todos/:id', async (req, res) => {
    const { id } = req.params;
    const result = await updateTodo({ id, ...req.body });
    res.status(result.success ? 200 : 400).json(result);
  });

  app.delete('/api/todos/:id', async (req, res) => {
    const { id } = req.params;
    const result = await deleteTodo(id);
    res.status(result.success ? 200 : 404).json(result);
  });

  // Archived To-Do tasks and checklists
  app.get('/api/projects/:projectId/archives', async (req, res) => {
    const { projectId } = req.params;
    const result = await getArchivesByProject(projectId);
    res.status(result.success ? 200 : 500).json(result);
  });

  app.post('/api/archives', async (req, res) => {
    const result = await createArchive(req.body);
    res.status(result.success ? 201 : 400).json(result);
  });

  app.post('/api/archives/bulk', async (req, res) => {
    const result = await createArchives(req.body?.items || []);
    res.status(result.success ? 201 : 400).json(result);
  });

  app.delete('/api/archives/:id', async (req, res) => {
    const { id } = req.params;
    const result = await deleteArchive(id);
    res.status(result.success ? 200 : 404).json(result);
  });

  // Vite middleware in development
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const server = app.listen(PORT, '0.0.0.0', () => {
    const ips = getNetworkIps();
    console.log(`\n======================================================`);
    console.log(`🚀 [DevDoc Vault] Server listening on:`);
    console.log(`💻 Local (Mac):    http://localhost:${PORT}`);
    if (ips.length > 0) {
      console.log(`📱 Mobile (Phone): http://${ips[0]}:${PORT}`);
      console.log(`   (Enter http://${ips[0]}:${PORT} on mobile or in the APK settings)`);
      console.log(`📥 Download APK:   http://${ips[0]}:${PORT}/download/apk`);
    }
    console.log(`======================================================\n`);
  });

  const handleShutdown = () => {
    server.close(() => {
      process.exit(0);
    });
  };
  process.on('SIGTERM', handleShutdown);
  process.on('SIGINT', handleShutdown);
}

startServer().catch((err) => {
  console.error('Fatal error starting server:', err);
  process.exit(1);
});
