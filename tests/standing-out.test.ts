import { describe, it } from 'node:test';
import assert from 'node:assert';
import { STANDING_OUT_TEMPLATES } from '../src/lib/templates';
import { compileProjectCaseStudy } from '../src/lib/projectCompiler';
import { extractFrontmatter } from '../src/lib/frontmatter';
import type { Project, DocumentWithParsedFrontmatter } from '../types/vault';

describe('Standing Out Templates Library', () => {
  it('should define all 5 core engineering pillars', () => {
    assert.strictEqual(STANDING_OUT_TEMPLATES.length, 5);

    const pillarKeys = STANDING_OUT_TEMPLATES.map((t) => t.pillarKey);
    assert.ok(pillarKeys.includes('tradeoffs'));
    assert.ok(pillarKeys.includes('cicd'));
    assert.ok(pillarKeys.includes('what_went_wrong'));
    assert.ok(pillarKeys.includes('verification'));
    assert.ok(pillarKeys.includes('quantified_impact'));
  });

  it('each template should have valid markdown scaffolds with frontmatter', () => {
    for (const tmpl of STANDING_OUT_TEMPLATES) {
      assert.ok(tmpl.scaffoldMd.startsWith('---'));
      assert.ok(tmpl.scaffoldMd.includes('title:'));
      assert.ok(tmpl.scaffoldMd.includes('tags:'));
      assert.ok(tmpl.defaultDocTitle.length > 0);
      assert.ok(tmpl.shortDesc.length > 0);
      assert.ok(tmpl.interviewerInsight.length > 0);
    }
  });
});

describe('Frontmatter Parsing', () => {
  it('should accurately parse metadata and body from markdown', () => {
    const md = `---
title: Test Architecture Decision
status: approved
tags: [database, sqlite, performance]
version: "1.0.0"
---

# Architecture Overview
This is the markdown body.`;

    const { frontmatter, body } = extractFrontmatter(md);

    assert.strictEqual(frontmatter.title, 'Test Architecture Decision');
    assert.strictEqual(frontmatter.status, 'approved');
    assert.deepStrictEqual(frontmatter.tags, ['database', 'sqlite', 'performance']);
    assert.strictEqual(frontmatter.version, '1.0.0');
    assert.ok(body.includes('# Architecture Overview'));
  });

  it('should handle markdown without frontmatter gracefully', () => {
    const rawMd = '# Just a Title\nNo frontmatter here.';
    const { frontmatter, body } = extractFrontmatter(rawMd);

    assert.deepStrictEqual(frontmatter, {});
    assert.strictEqual(body, rawMd);
  });
});

describe('Project Case Study & README Compiler', () => {
  it('should synthesize documents across all stages into a unified case study', () => {
    const sampleProject: Project = {
      id: 'test-proj',
      name: 'Distributed Order Service',
      slug: 'distributed-order-service',
      created_at: new Date().toISOString(),
    };

    const sampleDocs: DocumentWithParsedFrontmatter[] = [
      {
        id: 'doc-1',
        project_id: 'test-proj',
        title: 'ADR-001: Event-Driven Kafka Ingestion',
        stage: 'architecture',
        archetype: 'adr',
        frontmatter_json: '{}',
        frontmatter: {
          title: 'ADR-001: Event-Driven Kafka Ingestion',
          status: 'approved',
          tags: ['architecture', 'kafka'],
        },
        content_md: `---
title: ADR-001: Event-Driven Kafka Ingestion
status: approved
tags: [architecture, kafka]
---

## Context
Handling 10k orders/sec.`,
        updated_at: new Date().toISOString(),
      },
      {
        id: 'doc-2',
        project_id: 'test-proj',
        title: 'Production CI/CD Runbook',
        stage: 'deployment',
        archetype: 'release_runbook',
        frontmatter_json: '{}',
        frontmatter: {
          title: 'Production CI/CD Runbook',
          status: 'approved',
        },
        content_md: `---
title: Production CI/CD Runbook
status: approved
---

## Pipeline Triggers
GitHub Actions automated build.`,
        updated_at: new Date().toISOString(),
      },
    ];

    const compiled = compileProjectCaseStudy(sampleProject, sampleDocs);

    assert.ok(compiled.includes('# Distributed Order Service - Engineering Case Study & Architecture'));
    assert.ok(compiled.includes('1. Architecture & Key Trade-offs'));
    assert.ok(compiled.includes('ADR-001: Event-Driven Kafka Ingestion'));
    assert.ok(compiled.includes('4. Production Delivery & Zero-Downtime Deployment Runbook'));
    assert.ok(compiled.includes('Summary of Engineering Impact'));
  });
});
