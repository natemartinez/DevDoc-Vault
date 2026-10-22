import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { generateDocxBlob } from '../src/lib/docxExporter';
import { type DocumentBlock } from '../src/types/blocks';

describe('docxExporter', () => {
  it('generates a valid Word Document blob containing all block types', async () => {
    const testBlocks: DocumentBlock[] = [
      {
        id: '1',
        type: 'heading',
        content: 'System Overview',
        meta: { level: 1 },
      },
      {
        id: '2',
        type: 'text',
        content: 'This document specifies the persistence architecture for Doc-Tracker.',
      },
      {
        id: '3',
        type: 'flowchart',
        title: 'Topology Flowchart',
        content: 'graph TD\n  Client --> Server',
      },
      {
        id: '4',
        type: 'directory_tree',
        title: 'Source Layout',
        content: '├── src/\n└── package.json',
      },
      {
        id: '5',
        type: 'checklist',
        title: 'Pre-flight Checklist',
        content: '- [x] Unit tests passing\n- [ ] Staging deployed',
      },
      {
        id: '6',
        type: 'table',
        title: 'Comparison Matrix',
        content: '| Metric | Option A | Option B |\n| :--- | :--- | :--- |\n| Speed | Fast | Slow |',
      },
      {
        id: '7',
        type: 'callout',
        content: 'Ensure all migrations are run during low traffic.',
        meta: { tone: 'warning' },
      },
      {
        id: '8',
        type: 'masked_env',
        title: 'Environment Secrets',
        content: 'PORT=3000\nDB_PATH=data/vault.db',
      },
      {
        id: '9',
        type: 'code_snippet',
        title: 'calculate_pitch_trajectory',
        content: 'def calculate_pitch_trajectory():\n    return 42',
        meta: {
          language: 'python',
          filePath: 'backend/engine/pitching_engine/calculations.py',
          lineNumber: '35',
          description: 'Calculates aerodynamic Magnus drag.',
        },
      },
    ];

    const blob = generateDocxBlob(testBlocks, 'Architecture Spec', 'Architecture');
    assert.ok(blob);
    assert.equal(
      blob.type,
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document;charset=utf-8'
    );

    const textContent = await blob.text();
    assert.ok(textContent.includes('Architecture Spec'));
    assert.ok(textContent.includes('System Overview'));
    assert.ok(textContent.includes('This document specifies the persistence architecture'));
    assert.ok(textContent.includes('Topology Flowchart'));
    assert.ok(textContent.includes('Source Layout'));
    assert.ok(textContent.includes('Pre-flight Checklist'));
    assert.ok(textContent.includes('Comparison Matrix'));
    assert.ok(textContent.includes('Ensure all migrations are run during low traffic.'));
    assert.ok(textContent.includes('Environment Secrets'));
    assert.ok(textContent.includes('calculate_pitch_trajectory'));
    assert.ok(textContent.includes('PYTHON'));
    assert.ok(textContent.includes('backend/engine/pitching_engine/calculations.py'));
    assert.ok(textContent.includes('Calculates aerodynamic Magnus drag.'));
  });
});

