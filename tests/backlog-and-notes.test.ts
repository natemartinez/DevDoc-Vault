import { describe, it } from 'node:test';
import assert from 'node:assert';
import {
  createProject,
  renameProject,
  getProjects,
  upsertDocument,
  getDocumentsByProject,
  deleteProject,
} from '../app/actions/documents';
import { compileProjectCaseStudy } from '../src/lib/projectCompiler';
import { LIFECYCLE_STAGE_CONFIG, type LifecycleStage, type DocumentWithParsedFrontmatter } from '../types/vault';

describe('Backlog and Notes Classification (Documents & Projects)', () => {
  let backlogProjectId: string;
  let notesProjectId: string;
  let activeProjectId: string;

  it('should create projects with categories: active, backlog, and notes', async () => {
    // Default category should be active
    const p1 = await createProject({ name: 'Active Stream Processing' });
    assert.strictEqual(p1.success, true);
    assert.strictEqual(p1.data?.category, 'active');
    activeProjectId = p1.data!.id;

    // Explicit backlog project
    const p2 = await createProject({
      name: 'Future AI Agent Routing',
      description: 'Backlog research and early specifications',
      category: 'backlog',
    });
    assert.strictEqual(p2.success, true);
    assert.strictEqual(p2.data?.category, 'backlog');
    backlogProjectId = p2.data!.id;

    // Explicit notes project
    const p3 = await createProject({
      name: 'Infrastructure & Scratchpad Notes',
      description: 'Collection of developer meeting notes and scratchpads',
      category: 'notes',
    });
    assert.strictEqual(p3.success, true);
    assert.strictEqual(p3.data?.category, 'notes');
    notesProjectId = p3.data!.id;
  });

  it('should update project category via renameProject', async () => {
    // Change active project to backlog
    const res = await renameProject(
      activeProjectId,
      'Active Stream Processing (Shelved)',
      'Temporarily moved to backlog',
      'backlog'
    );
    assert.strictEqual(res.success, true);
    assert.strictEqual(res.data?.category, 'backlog');
    assert.strictEqual(res.data?.name, 'Active Stream Processing (Shelved)');

    // Verify fetched projects reflects the category update
    const listRes = await getProjects();
    assert.strictEqual(listRes.success, true);
    const found = listRes.data?.find((p) => p.id === activeProjectId);
    assert.strictEqual(found?.category, 'backlog');

    // Move back to active
    await renameProject(activeProjectId, 'Active Stream Processing', '', 'active');
  });

  it('should create and store documents with stage="backlog"', async () => {
    const docRes = await upsertDocument({
      project_id: backlogProjectId,
      title: 'Distributed Transaction Coordinator',
      stage: 'backlog',
      archetype: 'backlog_item',
      content_md: `---
title: "Distributed Transaction Coordinator"
status: draft
tags: [backlog, 2pc, consensus]
---

# Backlog Item
Evaluate 2PC vs Saga pattern for distributed inventory coordination.
`,
    });

    assert.strictEqual(docRes.success, true);
    assert.ok(docRes.data);
    assert.strictEqual(docRes.data.stage, 'backlog');
    assert.strictEqual(docRes.data.archetype, 'backlog_item');

    // Verify document retrieval by project
    const listRes = await getDocumentsByProject(backlogProjectId);
    assert.strictEqual(listRes.success, true);
    const backlogDoc = listRes.data?.find((d) => d.id === docRes.data!.id);
    assert.ok(backlogDoc);
    assert.strictEqual(backlogDoc.stage, 'backlog');
  });

  it('should create and store documents with stage="notes"', async () => {
    const docRes = await upsertDocument({
      project_id: notesProjectId,
      title: 'Weekly Systems Design Sync - Notes',
      stage: 'notes',
      archetype: 'meeting_notes',
      content_md: `---
title: "Weekly Systems Design Sync - Notes"
status: approved
tags: [notes, meeting, design]
---

# Meeting Notes
Discussion on query latency thresholds and cache warming strategy.
`,
    });

    assert.strictEqual(docRes.success, true);
    assert.ok(docRes.data);
    assert.strictEqual(docRes.data.stage, 'notes');
    assert.strictEqual(docRes.data.archetype, 'meeting_notes');

    // Verify document retrieval by project
    const listRes = await getDocumentsByProject(notesProjectId);
    assert.strictEqual(listRes.success, true);
    const notesDoc = listRes.data?.find((d) => d.id === docRes.data!.id);
    assert.ok(notesDoc);
    assert.strictEqual(notesDoc.stage, 'notes');
  });

  it('should verify LIFECYCLE_STAGE_CONFIG contains metadata for backlog and notes', () => {
    const backlogConfig = LIFECYCLE_STAGE_CONFIG['backlog'];
    assert.ok(backlogConfig);
    assert.strictEqual(backlogConfig.label, 'Backlog');
    assert.ok(backlogConfig.defaultArchetypes.includes('backlog_item'));
    assert.ok(backlogConfig.defaultArchetypes.includes('feature_request'));
    assert.ok(backlogConfig.defaultArchetypes.includes('roadmap_epic'));

    const notesConfig = LIFECYCLE_STAGE_CONFIG['notes'];
    assert.ok(notesConfig);
    assert.strictEqual(notesConfig.label, 'Notes');
    assert.ok(notesConfig.defaultArchetypes.includes('general_note'));
    assert.ok(notesConfig.defaultArchetypes.includes('meeting_notes'));
    assert.ok(notesConfig.defaultArchetypes.includes('research_scratchpad'));
  });

  it('should compile project case study including Backlog and Notes sections', () => {
    const sampleDocs: DocumentWithParsedFrontmatter[] = [
      {
        id: 'doc-1',
        project_id: activeProjectId,
        title: 'Core Engine ADR',
        stage: 'architecture',
        archetype: 'adr',
        content_md: '# Core Engine Architecture\nDetails of design.',
        frontmatter_json: '{}',
        frontmatter: { title: 'Core Engine ADR', status: 'approved', tags: ['architecture'] },
        updated_at: new Date().toISOString(),
      },
      {
        id: 'doc-2',
        project_id: activeProjectId,
        title: 'Future Sharding Plan',
        stage: 'backlog',
        archetype: 'roadmap_epic',
        content_md: '# Future Sharding\nExploration of range vs hash partitioning.',
        frontmatter_json: '{}',
        frontmatter: { title: 'Future Sharding Plan', tags: ['backlog', 'scaling'] },
        updated_at: new Date().toISOString(),
      },
      {
        id: 'doc-3',
        project_id: activeProjectId,
        title: 'Benchmarking Scratchpad',
        stage: 'notes',
        archetype: 'research_scratchpad',
        content_md: '# Benchmarking Notes\nFlamegraph analysis results.',
        frontmatter_json: '{}',
        frontmatter: { title: 'Benchmarking Scratchpad', tags: ['notes', 'profiling'] },
        updated_at: new Date().toISOString(),
      },
    ];

    const project = {
      id: activeProjectId,
      name: 'Active Stream Processing',
      slug: 'active-stream-processing',
      description: 'Stream processing platform',
      category: 'active' as const,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    };

    const compiled = compileProjectCaseStudy(project, sampleDocs);

    // Verify main headings are generated
    assert.ok(compiled.includes('# Active Stream Processing - Engineering Case Study & Architecture'));
    assert.ok(compiled.includes('## 1. Architecture & Key Trade-offs'));
    assert.ok(compiled.includes('## 6. Backlog & Future Roadmap'));
    assert.ok(compiled.includes('## Appendix: Engineering Notes & Research'));
    assert.ok(compiled.includes('### Future Sharding Plan'));
    assert.ok(compiled.includes('### Benchmarking Scratchpad'));
  });

  // Cleanup created test projects
  it('should cleanup test projects', async () => {
    if (activeProjectId) await deleteProject(activeProjectId);
    if (backlogProjectId) await deleteProject(backlogProjectId);
    if (notesProjectId) await deleteProject(notesProjectId);
  });
});
