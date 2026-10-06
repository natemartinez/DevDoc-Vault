/**
 * SWE Standing Out - Starter Templates Library
 * High-yield templates designed to make tracking architectural decisions,
 * failure modes, CI/CD pipelines, and quantified metrics zero-friction.
 */

import type { LifecycleStage, Archetype } from '@/types/vault';

export interface StandingOutTemplate {
  id: string;
  title: string;
  pillarName: string;
  pillarKey: 'tradeoffs' | 'cicd' | 'what_went_wrong' | 'verification' | 'quantified_impact' | 'directory_hierarchy';
  stage: LifecycleStage;
  archetype: Archetype;
  shortDesc: string;
  interviewerInsight: string;
  defaultDocTitle: string;
  scaffoldMd: string;
}

export const STANDING_OUT_TEMPLATES: StandingOutTemplate[] = [
  {
    id: 'adr-tradeoffs',
    title: 'ADR & Architectural Trade-offs',
    pillarName: 'Architectural Trade-offs',
    pillarKey: 'tradeoffs',
    stage: 'architecture',
    archetype: 'adr',
    shortDesc: 'State machine, caching, or database comparison matrix with accepted debt.',
    interviewerInsight: 'Hiring managers evaluate decision-making over features. Show why you chose this pattern over alternatives.',
    defaultDocTitle: 'ADR-001: [Decision Title] (e.g. SQLite WAL vs Remote API)',
    scaffoldMd: `---
title: "ADR-001: [Decision Title] (e.g. Local Persistence & State Engine)"
status: approved
tags: [architecture, trade-offs, state-machine, database]
version: "1.0.0"
date: "${new Date().toISOString().slice(0, 10)}"
authors: [Lead Engineer]
---

# Context & Problem Statement
Describe the core technical dilemma, engineering constraints, and business requirements. What bottleneck or failure mode were you solving for?

## Evaluation Matrix: Alternatives Considered

| Evaluation Metric | Option A: [Chosen Solution, e.g. SQLite WAL] | Option B: [Alternative, e.g. PostgreSQL / Remote DB] | Option C: [Alternative, e.g. LocalStorage / Raw JSON] |
| :--- | :--- | :--- | :--- |
| **Read/Write Latency** | < 1ms embedded IPC | 15-35ms network RTT | Fast reads, non-atomic writes |
| **Operational Overhead** | Zero daemon, single file | Requires cloud container & auth | High file-corruption risk |
| **Data Integrity** | ACID transactions with WAL | Full ACID over TCP | No schema enforcement |
| **Concurrency Model** | 1 Writer, N Concurrent Readers | MVCC Multi-Writer | Single thread UI block |

## Decision & Implementation
We selected **[Chosen Pattern / Technology]** because [state the primary technical justification: latency, simplicity, offline resilience, etc.].

### System Architecture Flow

\`\`\`mermaid
graph TD
    Client[Client UI / Edge] -->|Action / Event| Handler[Request Controller]
    Handler -->|Prepared Statement| Engine[(Chosen Engine / Storage)]
    Engine -.->|Immediate Result < 2ms| Handler
    Handler -->|Optimistic Update| Client
\`\`\`

## Consciously Accepted Technical Debt & Mitigations
Every architectural choice has trade-offs. Here is what we consciously accepted and how we mitigate it:
- **Limitation:** [e.g. Single-writer concurrency lock in SQLite].
  - *Mitigation:* Configured \`busy_timeout = 5000ms\` and asynchronous write batching.
- **Limitation:** [e.g. Memory overhead of in-memory caching].
  - *Mitigation:* Set maximum cache capacity with LRU eviction policy.
`,
  },
  {
    id: 'cicd-delivery',
    title: 'Production CI/CD & Delivery Runbook',
    pillarName: 'Production Delivery & CI/CD',
    pillarKey: 'cicd',
    stage: 'deployment',
    archetype: 'release_runbook',
    shortDesc: 'Automated delivery pipelines, secrets management, canary deployment, and rollback triggers.',
    interviewerInsight: 'Proves you ship past localhost:3000 with real delivery pipelines, automated quality gates, and failure safeguards.',
    defaultDocTitle: 'Production Zero-Downtime Release & CI/CD Runbook',
    scaffoldMd: `---
title: "Production Zero-Downtime Release & CI/CD Runbook"
status: approved
tags: [cicd, devops, deployment, automation, runbook]
version: "1.0.0"
date: "${new Date().toISOString().slice(0, 10)}"
---

# Delivery Pipeline Overview
This project does not stop at local testing. All deployments are governed by automated GitHub Actions CI/CD workflows and staged delivery.

## Automated Quality Gate (CI)
Every pull request triggers an automated validation pipeline:
1. **Static Analysis & Type Checking:** \`npm run lint\` (Zero TypeScript warnings).
2. **Automated Unit & Integration Test Suite:** \`npm test\` (Enforces >85% critical branch coverage).
3. **Optimized Production Bundling:** Compiles client assets and verifies build budget limits.

\`\`\`mermaid
stateDiagram-v2
    [*] --> PullRequest: Code Committed
    PullRequest --> LintAndTypecheck: Automated Trigger
    LintAndTypecheck --> TestSuite: Types Pass
    TestSuite --> StagingDeploy: All Tests Green
    StagingDeploy --> CanaryHealthCheck: Deploy Canary
    CanaryHealthCheck --> ProductionRelease: Latency < 100ms
    CanaryHealthCheck --> Rollback: Error Spike > 0.1%
    ProductionRelease --> [*]
    Rollback --> [*]
\`\`\`

## Staged Deployment & Rollback Strategy
- **Deployment Strategy:** [Canary / Blue-Green / Zero-downtime rolling update]
- **Health Verification:** Automated synthetic health probe executing \`GET /api/health\` every 10 seconds.
- **Automated Rollback Criteria:**
  - If 5xx response rate exceeds 0.05% in the first 5 minutes.
  - If p99 latency spikes above 250ms.
  - Rollback Command: \`git revert <commit-sha>\` or 1-click cloud revision rollback.

## Environment Secrets & Masking Protocol
All production environment secrets are encrypted in CI secret vaults:
\`\`\`env
# Database & Core Storage
DATABASE_URL=sqlite:///data/production.db

# Cryptographic Keys (Rotated every 90 days)
JWT_SIGNING_SECRET=****************************
DATA_ENCRYPTION_KEY=****************************
\`\`\`
`,
  },
  {
    id: 'what-went-wrong',
    title: '"What Went Wrong" Bottleneck & Post-Mortem',
    pillarName: '"What Went Wrong" Post-Mortem',
    pillarKey: 'what_went_wrong',
    stage: 'operations',
    archetype: 'postmortem',
    shortDesc: 'System bottleneck encountered, profiling data, root cause analysis, and architectural refactor.',
    interviewerInsight: 'Junior developers pretend everything went perfectly. Senior engineers discuss real bottlenecks and profiling breakthroughs.',
    defaultDocTitle: 'Post-Mortem: [Incident / Bottleneck Encountered]',
    scaffoldMd: `---
title: "Post-Mortem: [Incident / Bottleneck Encountered, e.g. Write Lock Contention Under Burst]"
status: approved
tags: [post-mortem, profiling, bottlenecks, performance, resilience]
version: "1.0.0"
date: "${new Date().toISOString().slice(0, 10)}"
---

# The Bottleneck / Failure Event
Describe what unexpected issue or performance cliff was encountered during load testing, staging, or production use.

- **Trigger:** [e.g. 50 concurrent writes during peak document sync].
- **Symptom:** [e.g. Latency spiked from 4ms to 1200ms; intermittently threw \`SQLITE_BUSY: database is locked\`].
- **Impact:** [e.g. Client UI froze for 1.2s; 3% of write requests failed with 500 error].

## Diagnostic Profiling & Root Cause

\`\`\`mermaid
sequenceDiagram
    autonumber
    participant Client as 50 Concurrent Clients
    participant Server as Server Thread
    participant DB as SQLite DB (Default Rollback Journal)
    Client->>Server: Burst Concurrent Writes
    Server->>DB: Attempt Exclusive Transaction Lock
    Note over DB: Default journal locks entire DB file
    DB-->>Server: SQLITE_BUSY (Lock Timeout)
    Server-->>Client: 500 Internal Error
\`\`\`

### Root Cause Analysis
1. **Mechanism:** The default journal mode acquired exclusive file locks during write transactions, preventing concurrent read queries and timing out waiting writers.
2. **Investigation Findings:** Node.js event loop wasn't blocked, but worker threads were queued waiting on disk file locks.

## Resolution & System Hardening
How the architecture was refactored to eliminate the bottleneck:
- [x] **Switched to Write-Ahead Logging (WAL):** Enabled \`PRAGMA journal_mode = WAL;\` allowing infinite concurrent readers while writing.
- [x] **Configured Busy Timeout:** Added \`PRAGMA busy_timeout = 5000;\` to gracefully queue brief lock contentions instead of crashing.
- [x] **Synchronous Normal Mode:** Configured \`PRAGMA synchronous = NORMAL;\` reducing sync disk flushes while maintaining ACID safety.

## Benchmark Verification: Before vs After

| Benchmark Metric | Before Refactor (Default Journal) | After Refactor (WAL Mode) | Improvement |
| :--- | :--- | :--- | :--- |
| **Write Throughput** | 42 tx/sec | 680 tx/sec | **16.1x faster** |
| **Read Latency (p99)** | 180ms (under write load) | 1.8ms | **99% reduction** |
| **Concurrency Error Rate**| 3.2% (\`SQLITE_BUSY\`) | 0.00% (0 errors in 10k req) | **100% resolved** |
`,
  },
  {
    id: 'verification-matrix',
    title: 'Deep Verification & Stress-Testing Matrix',
    pillarName: 'Deep Verification & Stress-Testing',
    pillarKey: 'verification',
    stage: 'testing',
    archetype: 'test_strategy',
    shortDesc: 'Automated test pyramid, stress benchmarks, and edge-case validation against failure states.',
    interviewerInsight: 'Shows deep code literacy over "vibe coding". Proves you benchmark and stress-test systems rather than just assembling them.',
    defaultDocTitle: 'Engineering Verification & Stress-Testing Strategy',
    scaffoldMd: `---
title: "Engineering Verification & Stress-Testing Strategy"
status: approved
tags: [testing, benchmarks, stress-testing, qa, coverage]
version: "1.0.0"
date: "${new Date().toISOString().slice(0, 10)}"
---

# Verification Philosophy
We do not rely on happy-path manual testing. All system components are verified across three tiers: unit contracts, integration boundaries, and high-concurrency stress benchmarks.

## Automated Test Pyramid

| Test Tier | Framework / Tool | Scope & Guarantees Verified | Execution Target |
| :--- | :--- | :--- | :--- |
| **Unit Tests** | Vitest / Jest | Pure functions, parsing edge-cases, validation logic, regex boundary conditions | < 500ms total |
| **Integration Tests** | Supertest / InMemory DB | SQLite foreign key cascades, transaction atomicity, HTTP status codes | < 2.0s total |
| **Concurrency Benchmarks**| Custom Node script / Autocannon | 100+ concurrent worker threads, memory leak detection, p99 latency | Automated CI run |

## Edge-Case & Failure Mode Test Cases
Key non-trivial failure modes explicitly covered by automated tests:
1. **Network Packet Loss & Reconnection:** Client gracefully falls back to local IndexedDB queue and retries when connection is restored.
2. **Corrupted Frontmatter Payload:** Parser safely recovers markdown body and provides fallback metadata rather than crashing.
3. **Database Disk Full / Lock Contention:** Graceful 429 / 503 response with retry-after header instead of unhandled promise rejection.

## Concurrency Stress Test Results

\`\`\`
=== SQLite WAL Concurrency Stress Test (1,000 Operations) ===
Concurrency Level: 50 concurrent workers
Total Operations:  1,000 transactions
Success Rate:      100.00% (0 errors)
Throughput:        842.15 ops/sec

Latency Breakdown:
- p50 (Median):   1.12ms
- p90:            2.85ms
- p95:            4.31ms
- p99:            8.40ms
- Max Latency:    14.20ms
============================================================
\`\`\`
`,
  },
  {
    id: 'quantified-impact',
    title: 'Quantified Impact & Resume Bullets',
    pillarName: 'Quantified Engineering Impact',
    pillarKey: 'quantified_impact',
    stage: 'development',
    archetype: 'module_spec',
    shortDesc: 'Architectural complexity breakdown and metric-driven resume bullet transformations.',
    interviewerInsight: 'Translates technical complexity into quantifiable resume bullets that command recruiter and manager attention.',
    defaultDocTitle: 'Quantified Engineering Impact & Resume Bullets',
    scaffoldMd: `---
title: "Quantified Engineering Impact & Resume Bullets"
status: approved
tags: [resume, metrics, engineering-impact, career, portfolio]
version: "1.0.0"
date: "${new Date().toISOString().slice(0, 10)}"
---

# Engineering Impact Summary
This document translates the architectural choices and operational achievements of this project into measurable metrics and high-impact resume bullets.

## Measurable Operational Metrics

| Metric Category | Baseline (Naive Implementation) | Optimized Architecture | Quantified Improvement |
| :--- | :--- | :--- | :--- |
| **Query Latency (p99)** | 45ms (remote cloud round-trip) | 1.8ms (local SQLite WAL) | **96% latency reduction** |
| **Deployment Overhead** | 25 minutes manual steps | Zero-touch GitHub Actions CI/CD | **100% manual overhead eliminated** |
| **Memory Footprint** | 220MB (heavy multi-process ORM) | 38MB (lightweight better-sqlite3) | **82% memory reduction** |
| **Offline Availability** | 0% (crashes on network disconnect) | 100% (offline IndexedDB with LWW sync) | **Zero-downtime offline capability** |

## Resume Bullet Transformations (Weak vs Strong)

### Bullet 1: Core Architecture & Data Persistence
- **Weak:** "Built a document tracking web application using React and SQLite."
- **Strong:** "Architected local-first documentation engine using React, Express, and better-sqlite3 with Write-Ahead Logging (WAL), achieving <2ms p99 read latencies and 100% offline availability via bidirectional IndexedDB sync."

### Bullet 2: Automated Delivery & Production Discipline
- **Weak:** "Deployed project with GitHub Actions."
- **Strong:** "Implemented automated GitHub Actions CI/CD pipeline enforcing static TypeScript analysis, automated Vitest coverage (>85%), and staged delivery, reducing deployment cycle time from 20 minutes to under 90 seconds."

### Bullet 3: Concurrency Optimization & Systems Debugging
- **Weak:** "Fixed database locking issues during high traffic."
- **Strong:** "Diagnosed and resolved SQLite write-lock contention under 50 concurrent writers by implementing WAL pragma tuning and busy-timeout queuing, elevating write throughput from 42 to 680 tx/sec with 0% error rate."
    `,
  },
];

export const FOLDER_HIERARCHY_TEMPLATE: StandingOutTemplate = {
  id: 'folder-hierarchy',
  title: 'Folder Directory & Module Hierarchy Architecture',
  pillarName: 'Repository Structure & Hierarchy',
  pillarKey: 'directory_hierarchy',
  stage: 'architecture',
  archetype: 'c4_model',
  shortDesc: 'Visual codebase tree layout, package boundaries, and Mermaid architectural dependency flow.',
  interviewerInsight: 'Staff and principal engineers look for clean modular boundaries. A well-documented directory hierarchy prevents spaghetti architecture and circular dependencies.',
  defaultDocTitle: 'Codebase Directory Structure & Module Hierarchy',
  scaffoldMd: `---
title: "Codebase Directory Structure & Module Hierarchy"
status: approved
tags: [architecture, directory-tree, modularity, codebase-layout, c4-model]
version: "1.0.0"
date: "${new Date().toISOString().slice(0, 10)}"
authors: [Lead Architect]
---

# Codebase Directory & Module Hierarchy

A clearly structured repository layout enforces separation of concerns, simplifies onboarding, and prevents cyclic dependencies between domain logic, persistence, and presentation layers.

## 1. Directory Tree Overview

\`\`\`text
my-project-root/
├── app/                  # Application routing & server mutations
│   ├── actions/          # Atomic server actions & IPC handlers
│   └── api/              # REST & HTTP controller routes
├── src/
│   ├── components/       # Modular UI & interactive presentation primitives
│   │   ├── ui/           # Atomic buttons, inputs, modals
│   │   └── editor/       # Rich markdown editing tools & quick command palettes
│   ├── lib/              # Client state, storage engines, & API clients
│   └── types/            # Strict TypeScript domain interfaces & data contracts
├── lib/
│   ├── db/               # SQLite database schemas, migrations, & WAL connection
│   └── utils/            # Cross-cutting serialization & crypto helpers
├── tests/                # Automated verification suites (unit, e2e, regressions)
├── public/               # Static web assets, icons, & compiled artifacts
├── config/               # Environment profiles, linting, & compiler configurations
└── docker/               # Container manifests & Dockerfile recipes
\`\`\`

## 2. Hierarchical Module Dependency Diagram

The diagram below illustrates the direction of dependencies. Higher layers (Presentation/App) depend on Core Domain and Utilities; Domain logic has zero dependencies on UI elements.

\`\`\`mermaid
graph TD
    subgraph Client["Presentation Layer [/src/components]"]
        AppView[Application Shell]
        EditorComp[Document Editor]
        OverviewComp[Project Overview]
    end

    subgraph Domain["Core Domain & Contracts [/src/types & /src/lib]"]
        VaultModels[Vault Types & Schemas]
        StateStore[Storage & Cache Engine]
        Compilers[README & Case Study Compiler]
    end

    subgraph Server["Server & API Gateway [/app/actions & /server.ts]"]
        Actions[Server Actions Controller]
        RestAPI[Express REST Endpoints]
    end

    subgraph Persistence["Persistence Layer [/lib/db]"]
        SQLiteEngine[(SQLite Database WAL)]
        MigrationRunner[Schema Migration Engine]
    end

    AppView --> StateStore
    EditorComp --> StateStore
    EditorComp --> VaultModels
    OverviewComp --> Compilers

    StateStore --> RestAPI
    RestAPI --> Actions
    Actions --> SQLiteEngine
    MigrationRunner --> SQLiteEngine
\`\`\`

## 3. Directory Responsibility Matrix

| Directory Path | Layer / Scope | Primary Responsibilities | Strict Dependency Rules |
| :--- | :--- | :--- | :--- |
| \`src/components/\` | Presentation | Interactive UI, stateful views, responsive drawers | May import from \`src/lib/\` and \`types/\`. Must NOT directly access SQLite. |
| \`src/lib/\` | Client Engine | IndexedDB fallback cache, API client, markdown parsing | May import from \`types/\`. |
| \`app/actions/\` | Application Core | Server-side mutations, transaction validation | May import from \`lib/db/\` and \`types/\`. |
| \`lib/db/\` | Persistence | SQLite WAL connection, foreign key cascades, migrations | Self-contained. No UI or network dependencies. |
| \`types/\` | Contracts | Shared TypeScript types, enums, & schemas | Zero dependencies. Pure type definitions only. |

## 4. Architectural Boundaries & Conventions
1. **Unidirectional Data Flow:** Presentation components dispatch actions through \`src/lib/api.ts\` which communicate with server actions; direct database queries are prohibited in client bundles.
2. **Zero Circular Imports:** Package imports must always point downward in the hierarchy (e.g. \`components\` -> \`lib\` -> \`types\`).
3. **Colocation of Feature Utilities:** Feature-specific helper logic is colocated with its component, while cross-cutting utilities reside in \`src/lib/\`.
`,
};

export const ALL_TEMPLATES: StandingOutTemplate[] = [
  ...STANDING_OUT_TEMPLATES,
  FOLDER_HIERARCHY_TEMPLATE,
];
