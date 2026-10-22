# DevDoc Vault

> **Local-first engineering documentation system designed to make tracking projects—and standing out as a software engineer—effortless and frictionless.**

[![TypeScript](https://img.shields.io/badge/TypeScript-5.8-blue.svg)](https://www.typescriptlang.org/)
[![React](https://img.shields.io/badge/React-19-cyan.svg)](https://react.dev/)
[![SQLite](https://img.shields.io/badge/SQLite-WAL-blueviolet.svg)](https://sqlite.org/)
[![Tests](https://img.shields.io/badge/Tests-Passing-emerald.svg)](#testing)

In a market saturated with tutorial clones and generic dashboards, standing out requires demonstrating that you think and operate like an engineer who ships maintainable, verified software.

**DevDoc Vault** helps developers document their projects across the 5 mandatory software lifecycle stages.

---

## Key Features

### 1. 📊 Project Overview
Every tracked project features a dedicated overview that surfaces lifecycle stage coverage and document organization. Browse documents by stage, jump straight into editing, or start a new document from a blank page or starter template.

### 2. ⚡ In-Editor Smart Starter Templates
Never face a blank cursor when documenting a system:
- Instant 1-click templates pre-populated with Markdown tables, frontmatter metadata, and reactive Mermaid diagrams.
- Contextual interviewer insights explaining *why* hiring managers look for each section.

### 3. 📄 1-Click "Export Case Study / README.md" Compiler
Synthesize all documents, trade-offs, and metrics for a tracked project into a clean, cohesive, GitHub-ready `README.md` or portfolio case study that can be dropped directly into that project's repository.

### 4. 🔒 Local-First Reliability & Device Sync
- **Zero Cloud Daemons Required:** Uses an embedded `better-sqlite3` database running in Write-Ahead Logging (WAL) mode with foreign-key cascades.
- **Offline Mobile Vault:** Bidirectional Last-Write-Wins (LWW) sync with IndexedDB for cross-device mobile and desktop editing.
- **Visual Mermaid Studio & Masked Secrets:** Interactive diagram editor with live rendering and toggle-masked `.env` secrets.

---

## Quickstart

Get running locally in under 30 seconds:

```bash
# 1. Clone repository and install dependencies
git clone https://github.com/your-username/Doc-Tracker.git
cd Doc-Tracker
npm install

# 2. Start development server
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser. Default projects and lifecycle documents will seed automatically on initial boot.

---

## Testing & Verification

Run the automated test suite verifying template schemas, frontmatter parsing, and project case study compilation:

```bash
npm test
```

Run TypeScript static typechecking:

```bash
npm run lint
```

Build the production bundles:

```bash
npm run build
```

---

## System Architecture

```mermaid
graph TD
    Client[React 19 SPA / Mobile APK] -->|REST / JSON| Server[Express API Server]
    Client <-->|Offline CRUD & LWW Sync| LocalStore[(IndexedDB Storage)]
    Server -->|Prepared Statements| Engine[(better-sqlite3 WAL Mode)]
    Server -->|Static Stream| Assets[./public/vault_assets]
    Client -->|1-Click Compiler| CaseStudy[Exported GitHub README.md]
```

---

## Project Structure

```
Doc-Tracker/
├── app/actions/           # Server actions for documents, attachments, and sync
├── lib/db/                # SQLite initialization, migrations, and WAL pragmas
├── src/
│   ├── components/        # React components (ProjectOverview, DocumentEditor, MarkdownRenderer)
│   ├── lib/               # Templates library, case study compiler, frontmatter parser
│   ├── App.tsx            # Main application layout and project routing
│   └── main.tsx           # React entrypoint
├── tests/                 # Automated test suite (templates, frontmatter, compiler)
├── server.ts              # Express API server & Vite middleware
└── capacitor.config.json  # Android Capacitor mobile wrapper config
```
