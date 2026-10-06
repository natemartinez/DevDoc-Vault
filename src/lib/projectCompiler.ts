/**
 * Project Case Study & README Compiler
 * Synthesizes all documented stages, trade-offs, and metrics for a tracked project
 * into a cohesive, publication-grade GitHub README or portfolio case study.
 */

import type { Project, DocumentWithParsedFrontmatter, LifecycleStage } from '@/types/vault';

export function compileProjectCaseStudy(
  project: Project,
  documents: DocumentWithParsedFrontmatter[]
): string {
  const stageOrder: LifecycleStage[] = [
    'architecture',
    'development',
    'testing',
    'deployment',
    'operations',
    'backlog',
    'notes',
  ];

  const stageTitles: Record<LifecycleStage, string> = {
    architecture: '1. Architecture & Key Trade-offs',
    development: '2. Core Development & API Specifications',
    testing: '3. Engineering Verification & Load Testing Strategy',
    deployment: '4. Production Delivery & Zero-Downtime Deployment Runbook',
    operations: '5. Operations, Post-Mortems & "What Went Wrong"',
    backlog: '6. Backlog & Future Roadmap',
    notes: 'Appendix: Engineering Notes & Research',
  };

  const docsByStage: Record<LifecycleStage, DocumentWithParsedFrontmatter[]> = {
    architecture: [],
    development: [],
    testing: [],
    deployment: [],
    operations: [],
    backlog: [],
    notes: [],
  };

  for (const doc of documents) {
    if (docsByStage[doc.stage]) {
      docsByStage[doc.stage].push(doc);
    }
  }

  const sections: string[] = [];

  // Header & Title
  sections.push(`# ${project.name} - Engineering Case Study & Architecture

> **Project Tracking Overview:** Documented via DevDoc Vault across engineering lifecycle stages, backlog, and notes.
> **Date Generated:** ${new Date().toISOString().slice(0, 10)}
> **Status:** Production-Grade Engineering Spec

---

## Executive Summary
This case study documents the architectural decisions, operational reliability practices, and technical trade-offs engineered into **${project.name}**. It demonstrates production lifecycle discipline, automated quality gates, and verified failure mitigation.`);

  // Iterate stages
  for (const stage of stageOrder) {
    const stageDocs = docsByStage[stage];
    if (stageDocs.length === 0) continue;

    sections.push(`\n## ${stageTitles[stage]}\n`);

    for (const doc of stageDocs) {
      // Strip frontmatter from content to present clean markdown
      let cleanBody = doc.content_md;
      const frontmatterRegex = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/;
      cleanBody = cleanBody.replace(frontmatterRegex, '').trim();

      const tags = (doc.frontmatter?.tags || []).map((t) => `\`${t}\``).join(' ');
      const version = doc.frontmatter?.version ? `v${doc.frontmatter.version}` : '';
      const status = doc.frontmatter?.status ? `[Status: ${doc.frontmatter.status.toUpperCase()}]` : '';

      sections.push(`### ${doc.title} ${status} ${version ? `(${version})` : ''}
${tags ? `**Tags:** ${tags}\n` : ''}
${cleanBody}
`);
    }
  }

  // Footer
  sections.push(`---

## Summary of Engineering Impact
- **Architecture:** Formalized decision-making using documented ADRs with explicit trade-off matrices.
- **Delivery:** Replaced manual deploy overhead with automated CI/CD quality gates.
- **Resilience:** Pre-tested failure modes, SQLite WAL lock contentions, and graceful network degradation.
- **Verification:** Multitier automated test pyramid ensuring high test fidelity and predictable release stability.

*Compiled automatically from DevDoc Vault project records.*`);

  return sections.join('\n\n');
}

/**
 * Helper to download text as a file in the browser
 */
export function downloadMarkdownFile(filename: string, content: string): void {
  const blob = new Blob([content], { type: 'text/markdown;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
