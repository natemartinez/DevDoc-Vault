import { describe, it } from 'node:test';
import assert from 'node:assert';
import {
  STANDING_OUT_TEMPLATES,
  FOLDER_HIERARCHY_TEMPLATE,
  ALL_TEMPLATES,
} from '../src/lib/templates';
import { QUICK_COMMANDS } from '../src/components/QuickCommandsBox';
import { extractFrontmatter } from '../src/lib/frontmatter';

describe('Folder Directory Hierarchy Template', () => {
  it('should define FOLDER_HIERARCHY_TEMPLATE with valid metadata', () => {
    assert.strictEqual(FOLDER_HIERARCHY_TEMPLATE.id, 'folder-hierarchy');
    assert.strictEqual(FOLDER_HIERARCHY_TEMPLATE.stage, 'architecture');
    assert.strictEqual(FOLDER_HIERARCHY_TEMPLATE.archetype, 'c4_model');
    assert.ok(FOLDER_HIERARCHY_TEMPLATE.title.includes('Directory'));
    assert.ok(FOLDER_HIERARCHY_TEMPLATE.shortDesc.length > 0);
    assert.ok(FOLDER_HIERARCHY_TEMPLATE.interviewerInsight.length > 0);
  });

  it('should contain a visual directory tree and a Mermaid diagram in scaffoldMd', () => {
    const md = FOLDER_HIERARCHY_TEMPLATE.scaffoldMd;
    assert.ok(md.includes('```text'));
    assert.ok(md.includes('├── src/'));
    assert.ok(md.includes('├── app/'));
    assert.ok(md.includes('├── tests/'));
    assert.ok(md.includes('```mermaid'));
    assert.ok(md.includes('graph TD'));
    assert.ok(md.includes('Presentation Layer'));
    assert.ok(md.includes('Persistence Layer'));
  });

  it('should parse frontmatter cleanly from FOLDER_HIERARCHY_TEMPLATE scaffold', () => {
    const { frontmatter, body } = extractFrontmatter(FOLDER_HIERARCHY_TEMPLATE.scaffoldMd);
    assert.strictEqual(frontmatter.title, 'Codebase Directory Structure & Module Hierarchy');
    assert.strictEqual(frontmatter.status, 'approved');
    assert.ok(Array.isArray(frontmatter.tags));
    assert.ok(frontmatter.tags.includes('directory-tree'));
    assert.ok(frontmatter.tags.includes('architecture'));
    assert.ok(body.includes('## 1. Directory Tree Overview'));
    assert.ok(body.includes('## 3. Directory Responsibility Matrix'));
  });

  it('should maintain backward compatibility for STANDING_OUT_TEMPLATES while exposing ALL_TEMPLATES', () => {
    // 5 core engineering templates must remain exactly 5
    assert.strictEqual(STANDING_OUT_TEMPLATES.length, 5);

    // ALL_TEMPLATES includes the 5 engineering templates + the folder hierarchy template
    assert.strictEqual(ALL_TEMPLATES.length, 6);
    assert.ok(ALL_TEMPLATES.some((t) => t.id === 'folder-hierarchy'));
    assert.ok(ALL_TEMPLATES.some((t) => t.id === 'adr-tradeoffs'));
    assert.ok(ALL_TEMPLATES.some((t) => t.id === 'cicd-delivery'));
  });
});

describe('Quick Commands Box Commands Palette', () => {
  it('should provide comprehensive markdown commands across all core categories', () => {
    assert.ok(QUICK_COMMANDS.length >= 20);

    const categories = new Set(QUICK_COMMANDS.map((c) => c.category));
    assert.ok(categories.has('Formatting'));
    assert.ok(categories.has('Headings'));
    assert.ok(categories.has('Lists'));
    assert.ok(categories.has('Tables'));
    assert.ok(categories.has('Diagrams'));
    assert.ok(categories.has('Callouts'));
    assert.ok(categories.has('Code'));
  });

  it('should include the Directory Tree command in Diagrams category', () => {
    const treeCmd = QUICK_COMMANDS.find((c) => c.id === 'folder-tree-diagram');
    assert.ok(treeCmd);
    assert.strictEqual(treeCmd.category, 'Diagrams');
    assert.strictEqual(treeCmd.label, 'Directory Tree');
    assert.ok(treeCmd.snippet?.includes('├── src/'));
    assert.ok(treeCmd.snippet?.includes('├── app/'));
  });

  it('should define valid prefix/suffix pairs for text wrapping commands', () => {
    const boldCmd = QUICK_COMMANDS.find((c) => c.id === 'bold');
    assert.strictEqual(boldCmd?.prefix, '**');
    assert.strictEqual(boldCmd?.suffix, '**');

    const italicCmd = QUICK_COMMANDS.find((c) => c.id === 'italic');
    assert.strictEqual(italicCmd?.prefix, '*');
    assert.strictEqual(italicCmd?.suffix, '*');

    const codeCmd = QUICK_COMMANDS.find((c) => c.id === 'inline-code');
    assert.strictEqual(codeCmd?.prefix, '`');
    assert.strictEqual(codeCmd?.suffix, '`');

    const h2Cmd = QUICK_COMMANDS.find((c) => c.id === 'h2');
    assert.strictEqual(h2Cmd?.prefix, '## ');
  });

  it('should define valid markdown tables and callout alert snippets', () => {
    const tableCmd = QUICK_COMMANDS.find((c) => c.id === 'table-2x3');
    assert.ok(tableCmd?.snippet?.includes('| :--- |'));

    const noteCmd = QUICK_COMMANDS.find((c) => c.id === 'callout-note');
    assert.ok(noteCmd?.snippet?.includes('> [!NOTE]'));

    const warnCmd = QUICK_COMMANDS.find((c) => c.id === 'callout-warning');
    assert.ok(warnCmd?.snippet?.includes('> [!WARNING]'));
  });
});
