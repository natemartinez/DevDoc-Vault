# Physical Notes to Native DevDoc Vault Documents

## Goal

Batch-convert photographed handwritten pages into normal DevDoc Vault documents that look and behave as if they were authored digitally: native Markdown/blocks, ordinary frontmatter, no visible import markers, backdated document dates, and no scans attached to the vault.

## Locked Decisions

- Processing: cloud multimodal transcription (Gemini vision), not local OCR.
- Entry point: batch CLI inbox; no in-app capture UI in phase 1.
- Granularity: one document per photographed page.
- Fidelity: verbatim transcript; preserve wording, ordering, lists, tables, and checklists. Mark unreadable text as `[illegible]`. Do not summarize or invent.
- Diagrams: transcribe labels and relationships as text or a table. Do not generate Mermaid. Keep the original sketch in the external archive.
- Mapping: per-page review manifest with project, stage, folder, title, date, tags, and approval.
- Review: ingest and dry-run first; write only with an explicit apply command. Low-confidence pages are not auto-approved.
- Dates: `note_date` is required in the manifest; prefill from handwriting, filename, EXIF, or file mtime, then confirm.
- Timeline: backdate `documents.updated_at` to the note date. Backdate `projects.created_at` and `folders.created_at` only when the importer creates them. Existing records are never backdated.
- Originals: archive outside the vault. Do not attach scans to documents or place them under `public/vault_assets/`.
- Projects: a page’s `project_slug` must resolve to an existing project. Create a project only with an explicit `--create-project` flag.
- Formats: JPEG, PNG, WebP, and HEIC phone photos. PDFs and TIFF are out of scope for phase 1.
- Visibility: direct SQLite writes; app server mode sees the documents after refresh. Local/offline IndexedDB mode requires a normal sync pull.
- Provenance: keep the source hash, original filename, model, prompt version, and prior row values in a sidecar manifest outside the vault. Do not put `imported`, `ocr`, `scan`, `source`, or `managed_by` metadata in document frontmatter or tags.

## Lean v1 Scope

The full design below is a safety reference. Build this smaller version first:

**Keep**
- Gemini vision transcription with a verbatim structured-output contract.
- JPEG/PNG/WebP/HEIC intake, orientation correction, EXIF/filename/mtime date prefill.
- One document per page and the per-page review manifest.
- Existing project lookup; `--create-project` only when explicitly requested.
- Existing folder lookup; otherwise import unfiled.
- Backdated `updated_at`; backdated project `created_at` only when creating a project.
- Deterministic document IDs, duplicate skipping, dry-run/apply separation.
- SQLite backup, one transaction, validation, and originals archived outside the vault.
- Simple rollback that deletes batch-created documents and only removes a batch-created project when it is empty.

**Defer**
- `--update-existing` and restoration of prior row values.
- Plan fingerprinting and `--accept-plan-changes`.
- Automatic folder creation.
- Multi-module refactoring or UI work.

This removes the main over-engineering without weakening the guarantees that matter for irreplaceable notes: no accidental writes, no import traces, no backdating mistakes, and no unrecoverable batch.

## Architecture

Add a new skill:

```text
.kilo/skills/physical-notes-import/
├── SKILL.md
└── scripts/
    ├── notes-import.mjs
    └── lib/
        ├── config.mjs
        ├── images.mjs
        ├── gemini.mjs
        ├── schema.mjs
        ├── render.mjs
        ├── manifest.mjs
        ├── plan.mjs
        ├── db.mjs
        └── validate.mjs
```

Add one integration test:

```text
tests/physical-notes-import.test.ts
```

The CLI uses Node 22+, ESM, `better-sqlite3`, `@google/genai`, `dotenv`, `sharp`, and `exifr`. `@google/genai` is already a runtime dependency. Add `sharp` and `exifr` as dev dependencies for the CLI; they must not affect the app bundle or Android build.

## Local Directories

All are gitignored:

```text
notes-inbox/                 # source photos
notes-work/<batch-id>/       # manifest, transcripts, previews, plans
notes-archive/<batch-id>/    # original photos plus checksums
backups/                     # database backups
```

Work batch layout:

```text
notes-work/<batch-id>/
├── manifest.json            # human-editable source of truth
├── preview.md               # readable transcript and metadata review
├── normalized/              # orientation-corrected images sent to the model
├── transcripts/             # per-page structured transcription JSON
├── plan.json                # resolved dry-run plan
└── applied.json             # created/updated IDs and rollback data
```

`notes-import.config.json` (optional, project root) controls paths, model, confidence threshold, timezone, max image size, and concurrency. CLI flags and environment variables override it. `GEMINI_API_KEY` comes from `.env`; `GEMINI_MODEL` selects a vision-capable model. Never log the key.

## CLI Workflow

```bash
# 1. Transcribe the inbox. No database writes.
node .kilo/skills/physical-notes-import/scripts/notes-import.mjs ingest

# 2. Review and edit notes-work/<batch>/manifest.json and preview.md.
#    Set approved=true only for pages that should be imported.

# 3. Resolve project/folder/date actions without writing.
node .kilo/skills/physical-notes-import/scripts/notes-import.mjs apply --batch <batch-id> --dry-run

# 4. Apply the reviewed plan.
node .kilo/skills/physical-notes-import/scripts/notes-import.mjs apply --batch <batch-id> --apply

# 5. Verify or undo the batch.
node .kilo/skills/physical-notes-import/scripts/notes-import.mjs status --batch <batch-id>
node .kilo/skills/physical-notes-import/scripts/notes-import.mjs rollback --batch <batch-id>
```

Useful options:

- `--inbox <path>`: source directory.
- `--config <path>`: importer config.
- `--db <path>`: SQLite vault database.
- `--create-project`: allow creation of missing projects from manifest metadata.
- Folder creation is deferred in v1: the folder must already exist, or the page imports unfiled.
- `--update-existing`: deferred in v1; duplicates are skipped.
- `--force`: re-transcribe during ingest instead of using cached results.
- `--accept-plan-changes`: deferred in v1; apply revalidates the manifest before writing.
- `--json`: machine-readable output.

## Ingest Pipeline

1. Scan `notes-inbox/` for supported image files. Skip hidden files and unsupported types with a report entry.
2. Read the file SHA-256, file mtime, and EXIF `DateTimeOriginal` when available.
3. Normalize with `sharp`: apply EXIF orientation, resize so the long edge is at most 2200 px, convert to JPEG, and strip metadata before sending to the model. Keep the original untouched.
4. If normalization fails, mark the page failed with an actionable error. Do not send an image that cannot be oriented or decoded.
5. Reuse cached transcription by source SHA-256 unless `--force`.
6. Send the normalized image to Gemini with the verbatim transcription contract.
7. Validate the structured response. Retry once with a repair prompt if JSON or block validation fails. After retries, mark the page failed.
8. Write `transcripts/<doc-id>.json`, then write `manifest.json` and `preview.md`. Do not touch SQLite.

### Transcription Contract

Ask the model to return JSON only:

```json
{
  "title": "short descriptive title",
  "detected_date": "YYYY-MM-DD or null",
  "confidence": 0.0,
  "multiple_pages_detected": false,
  "tags": ["topic"],
  "blocks": [
    { "type": "heading", "level": 1, "text": "..." },
    { "type": "text", "text": "..." },
    { "type": "checklist", "items": [{ "text": "...", "checked": false }] },
    { "type": "table", "headers": ["..."], "rows": [["..."]] },
    { "type": "callout", "tone": "info", "text": "..." },
    { "type": "code", "language": "text", "text": "..." },
    { "type": "divider" }
  ],
  "uncertainties": ["..."],
  "diagram_notes": [{ "labels": ["..."], "relationships": ["..."] }]
}
```

Prompt rules:

- Transcribe exactly what is visible. Do not summarize, explain, correct, or invent.
- Preserve order, headings, checklists, tables, and code-like text.
- Mark unreadable spans as `[illegible]`.
- For diagrams, record only visible labels and relationships in `diagram_notes`; never generate Mermaid.
- Do not include scan filenames, camera information, or import commentary.
- Set `multiple_pages_detected` when one photo contains more than one page.

### Manifest Entry

Each page entry contains:

```json
{
  "source": "IMG_1234.HEIC",
  "source_sha256": "...",
  "doc_id": "note_<deterministic-hash>",
  "transcript": "transcripts/note_....json",
  "confidence": 0.92,
  "multiple_pages_detected": false,
  "needs_review": false,
  "approved": true,
  "note_date": "2024-05-12",
  "note_time": "12:00",
  "title": "...",
  "project_slug": "doc-tracker",
  "stage": "notes",
  "folder": "Meeting Notes",
  "archetype": "general_note",
  "tags": ["..."],
  "status": "approved",
  "warnings": []
}
```

`approved` defaults to true only when confidence is at or above the configured threshold and no structural warning exists. Set it to false for pages needing manual correction. `apply` imports only approved pages and reports the rest as pending.

Defaults applied during ingest: `stage` is `notes`, `status` is `approved`, `archetype` is the stage default, and `folder` is empty. `project_slug` is left blank unless `defaultProjectSlug` is configured; blank or unknown projects are validation errors, so the operator must map them explicitly. The model suggests title, tags, and date only; it does not choose project or stage.

## Planning and Mapping

`apply --dry-run` reads the manifest and current database, then writes `plan.json` with one action per approved page.

| Manifest field | Tracker field |
| --- | --- |
| `project_slug` | Resolve `projects.id`; error if missing unless `--create-project` |
| `folder` + `stage` | Resolve `folders.id` by project, name, and stage; missing folder is a validation error unless `folder` is cleared |
| `title` | `documents.title` |
| `stage` | `documents.stage` |
| `archetype` | `documents.archetype`; use the stage default when omitted |
| `tags`, `status`, `title`, `note_date` | `documents.frontmatter_json` and Markdown frontmatter |
| `note_date` + `note_time` | `documents.updated_at` as a local-time ISO timestamp |
| `transcript.blocks` | Rendered into `documents.content_md` |
| `source_sha256` + `project_slug` | Deterministic `doc_id` and duplicate detection |
| `source` | Sidecar provenance only; never document content |

Duplicate behavior:

- Same deterministic ID or same `source_sha256` already imported: skip and report.
- `--update-existing` is deferred in v1; re-importing a corrected page requires deleting the existing document first.
- Re-photographed pages with different hashes are not automatically merged; report a possible duplicate if normalized text hashes match.

Project creation with `--create-project` uses manifest `project_name`, `project_description`, and `project_category`, generates a unique slug, and sets `created_at` to the earliest note date in the batch. Existing project metadata is never changed.

Folder creation is deferred in v1. A specified folder must already exist for the project and stage; otherwise the manifest is a validation error, or the operator clears `folder` to import the page unfiled in its stage. This avoids accidental folder clutter and removes a branch from the first implementation.

Date validation:

- `note_date` is required and must be `YYYY-MM-DD`.
- `note_time` defaults to `12:00` local time.
- Warn when a note date is in the future.
- Warn when a note date precedes an existing project’s `created_at`; require `--allow-pre-project-dates` before applying.
- Use the batch timezone from config, or the system timezone when unset.

## Native Rendering

Render frontmatter and content deterministically from the manifest and transcript:

```yaml
---
title: "..."
status: "approved"
tags: ["..."]
date: "2024-05-12"
---
```

Do not include `managed_by`, `imported`, `ocr`, `scan`, `source`, filenames, model names, or import commentary. Strip provenance-like title/tag tokens such as `scan`, `scanned`, `handwritten`, `photo`, `ocr`, `import`, and `IMG_` before writing. Keep the original filename in the sidecar only.

Markdown rendering rules:

- Headings: `#`, `##`, `###` from block level.
- Text: preserve paragraphs; escape leading Markdown control characters so text cannot accidentally become a heading, table, checklist, callout, divider, or code fence.
- Checklists: `- [ ]` / `- [x]`.
- Tables: escape `|` and newlines in cells.
- Callouts: `> [!NOTE]`, `> [!TIP]`, `> [!WARNING]`.
- Code: fenced block with the provided language; choose a fence longer than any internal fence.
- Dividers: `---`.
- No scan/image Markdown tags.

The resulting Markdown must round-trip through the existing `markdownToBlocks` parser without creating unintended block types.

## Apply, Validation, and Rollback

`apply --apply`:

1. Recompute the plan from the reviewed manifest and current database.
2. Refuse to apply pages that are not approved or fail schema/date/project validation.
3. Back up the database with SQLite’s online backup API to `backups/notes-import-<batch>-<timestamp>.db`.
4. Copy originals to `notes-archive/<batch>/` before writing.
5. Open a transaction and create the project when explicitly allowed, resolve existing folders, and insert documents.
6. Validate inside the transaction: project/folder ownership, document fields, content hash, backdated timestamps, no import markers, and no attachment rows.
7. Commit. Then remove successfully archived originals from the inbox.
8. Write `applied.json` with created IDs, archive paths, model, and prompt version.
9. Run `PRAGMA quick_check` and `PRAGMA foreign_key_check` after commit and report any failure.

If any step before commit fails, roll back the transaction and remove any archive copies created for the batch. If validation fails, do not report success.

`rollback`:

- Delete documents created by the batch.
- Delete a project only when it was created by the batch and contains no remaining documents. Prior-row restoration is deferred with `--update-existing`.
- Optionally restore originals from the archive to the inbox.
- Never delete records not recorded in `applied.json`.

## Safety and Privacy

- Doc-Tracker itself requires no API key for local use. The physical-notes importer requires a Gemini API key because it sends page images to a cloud vision model. Configure `GEMINI_API_KEY` and optionally `GEMINI_MODEL` in `.env`; the app server does not use that key in phase 1.
- No database writes during `ingest` or `apply --dry-run`.
- Explicit `--apply` required for writes.
- Project creation requires `--create-project`.
- Originals are archived outside the vault and are never served by the app.
- Scans are sent to Gemini; this is an accepted trade-off. Do not import pages containing secrets unless that exposure is acceptable.
- Never log `GEMINI_API_KEY` or full image payloads.
- Add `notes-inbox/`, `notes-work/`, `notes-archive/`, and `backups/` to `.gitignore`.
- Keep `notes-import.config.json` free of secrets.
- The importer does not modify app source, the server, IndexedDB, attachments, todos, or archives.
- If the app is in local/offline mode, imported records will not appear until the normal sync pull.

## Implementation Steps

1. Add `sharp` and `exifr` dev dependencies and gitignore entries for inbox, work, archive, and backups.
2. Create `.kilo/skills/physical-notes-import/SKILL.md` with the workflow, commands, safety rules, and review expectations.
3. Implement `config.mjs`: path resolution, config/env overrides, timezone, thresholds, and model selection.
4. Implement `images.mjs`: supported-format validation, SHA-256, EXIF date extraction, orientation correction, resizing, JPEG normalization, and archive copying.
5. Implement `gemini.mjs`: Gemini client, verbatim prompt, structured JSON response, retry/repair behavior, caching by source hash, and a mock adapter for tests.
6. Implement `schema.mjs`: block schema validation, confidence and warning rules, tag sanitization, title/date normalization, and deterministic doc ID generation.
7. Implement `render.mjs`: frontmatter and Markdown rendering with escaping and round-trip safety.
8. Implement `manifest.mjs` and `plan.mjs`: manifest read/write, preview generation, project/folder resolution, duplicate detection, and backdating.
9. Implement `db.mjs` and `validate.mjs`: SQLite table checks, backup, transaction, apply, simple rollback, and validation.
10. Implement `notes-import.mjs`: `ingest`, `apply --dry-run`, `apply --apply`, `status`, and `rollback` subcommands.
11. Add tests with a mock transcription adapter and temporary SQLite schema.
12. Run `npm run lint` and `npm test`.
13. Perform a manual smoke test with one photo against a temporary database copy, inspect `preview.md`, apply, and verify the document in the app.

## Test Coverage

- Manifest validation and confidence gating.
- Date parsing, timezone conversion, and backdated `updated_at`.
- Deterministic IDs and duplicate detection.
- Markdown rendering and block-parser round trips, including escaping.
- No import markers in frontmatter, content, or tags.
- Project creation only with the explicit flag.
- Folder reuse; missing folders import unfiled in v1.
- Transaction rollback on validation failure.
- `apply` without `--apply` performs no writes.
- Rerun after apply is a no-op or reports skips.
- `rollback` removes only batch-created records.
- Originals remain outside `public/vault_assets/`.

## Acceptance Criteria

- `ingest` produces a review manifest and preview without touching the database.
- A reviewed high-confidence page applies as a native document with the correct project, stage, folder, tags, content, and backdated date.
- A low-confidence or unapproved page is not written.
- No document frontmatter, tags, content, or attachments reveal the physical/import origin.
- Rerunning the batch does not create duplicates.
- `rollback` removes the batch-created documents and any empty batch-created project without deleting unrelated records.
- The app shows the imported documents after a refresh in server mode.
- `npm run lint` and `npm test` pass.

## Open Questions and Assumptions

- Verify a vision-capable Gemini model available to the configured API key at implementation time; keep it behind `GEMINI_MODEL` rather than hardcoding an unverified model ID.
- Confirm that the installed `sharp` build can decode the HEIC files produced by the user’s phone. If it cannot, fail the affected page with a conversion instruction rather than silently skipping it.
- The batch timezone defaults to the system timezone. If notes were written in a different timezone, set `timezone` in the importer config before apply.
- The app has no per-document `created_at`, so backdating is limited to `updated_at`; project and folder `created_at` can be backdated only when the importer creates those records.
- Existing projects are never renamed, re-described, or backdated. A note dated before the project’s existing `created_at` requires an explicit override.

## Out of Scope

- In-app camera/upload UI.
- PDF, TIFF, DOCX, or text-file ingestion.
- Local OCR fallback.
- Automatic topic grouping across pages.
- Mermaid generation from sketches.
- Attaching original scans to documents.
- Changing existing app schema, APIs, or sync behavior.
- Cloud providers other than Gemini.
