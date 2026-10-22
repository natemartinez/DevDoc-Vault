import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import {
  createDefaultBlock,
  markdownToBlocks,
  blocksToMarkdown,
} from '../src/lib/blockSerializer';
import { type DocumentBlock } from '../src/types/blocks';

describe('blockSerializer', () => {
  it('creates pre-populated default blocks for all block types', () => {
    const types = [
      'flowchart',
      'sequence',
      'directory_tree',
      'checklist',
      'table',
      'callout',
      'masked_env',
      'code_snippet',
      'image',
      'heading',
      'text',
      'divider',
    ] as const;

    for (const type of types) {
      const block = createDefaultBlock(type);
      assert.equal(block.type, type);
      assert.ok(block.id);
      if (type !== 'divider' && type !== 'image') {
        assert.ok(block.content);
      }
    }
  });

  it('parses standalone PNG image markdown and round-trips it', () => {
    const md = '![Pitch trajectory](/vault_assets/pitch-trajectory.png "Plate arrival")';
    const blocks = markdownToBlocks(md);
    assert.equal(blocks.length, 1);
    assert.equal(blocks[0].type, 'image');
    assert.equal(blocks[0].content, '/vault_assets/pitch-trajectory.png');
    assert.equal(blocks[0].meta?.alt, 'Pitch trajectory');
    assert.equal(blocks[0].title, 'Plate arrival');

    const roundTrip = markdownToBlocks(blocksToMarkdown(blocks));
    assert.equal(roundTrip.length, 1);
    assert.equal(roundTrip[0].type, 'image');
    assert.equal(roundTrip[0].content, '/vault_assets/pitch-trajectory.png');
    assert.equal(roundTrip[0].meta?.alt, 'Pitch trajectory');
    assert.equal(roundTrip[0].title, 'Plate arrival');
  });

  it('parses horizontal rules into divider blocks and round-trips them', () => {
    const blocks = markdownToBlocks('Before\n\n---\n\nAfter');
    assert.deepEqual(
      blocks.map((block) => block.type),
      ['text', 'divider', 'text']
    );
    assert.equal(blocksToMarkdown(blocks).trim(), 'Before\n\n---\n\nAfter');
  });

  it('parses markdown with mermaid flowcharts and sequences into distinct blocks', () => {
    const md = `
# Architecture Overview

Here is the system topology:

\`\`\`mermaid
graph TD
  A[Client] --> B[Server]
\`\`\`

And the interaction sequence:

\`\`\`mermaid
sequenceDiagram
  Client->>Server: Request
  Server-->>Client: Response
\`\`\`
`;

    const blocks = markdownToBlocks(md);
    assert.equal(blocks.length, 5);
    assert.equal(blocks[0].type, 'heading');
    assert.equal(blocks[1].type, 'text');
    assert.equal(blocks[2].type, 'flowchart');
    assert.equal(blocks[3].type, 'text');
    assert.equal(blocks[4].type, 'sequence');
  });

  it('preserves attached block titles from preceding headings', () => {
    const md = `
### Production System Flowchart

\`\`\`mermaid
graph TD
  Gateway --> Service
\`\`\`

### Verification Tasks

- [x] Tested unit flows
- [ ] Staging deployed
`;

    const blocks = markdownToBlocks(md);
    assert.equal(blocks.length, 2);
    assert.equal(blocks[0].type, 'flowchart');
    assert.equal(blocks[0].title, 'Production System Flowchart');
    assert.equal(blocks[1].type, 'checklist');
    assert.equal(blocks[1].title, 'Verification Tasks');
  });

  it('parses directory hierarchy trees whether fenced or raw', () => {
    const rawTreeMd = `
├── src/
│   ├── components/
│   └── lib/
└── package.json
`;

    const blocks = markdownToBlocks(rawTreeMd);
    assert.equal(blocks.length, 1);
    assert.equal(blocks[0].type, 'directory_tree');
    assert.ok(blocks[0].content.includes('src/'));
  });

  it('parses callout alerts and maintains tone', () => {
    const md = `
> [!WARNING]
> Database migrations must be run sequentially during low-traffic windows.
`;

    const blocks = markdownToBlocks(md);
    assert.equal(blocks.length, 1);
    assert.equal(blocks[0].type, 'callout');
    assert.equal(blocks[0].meta?.tone, 'warning');
    assert.ok(blocks[0].content.includes('Database migrations must be run'));
  });

  it('parses code snippets with file, line, and capability attributes into code_snippet blocks', () => {
    const md = `
\`\`\`python title="calculate_pitch_trajectory" file="backend/engine/pitching_engine/calculations.py" line="35" desc="Calculates aerodynamic Magnus drag and plate crossing coordinates." theme="night-owl"
def calculate_pitch_trajectory(release_speed: float, spin_axis: float, spin_rate: float):
    drag = compute_magnus_drag(spin_axis, spin_rate)
    return solve_bivariate_trajectory(release_speed, drag)
\`\`\`
`;

    const blocks = markdownToBlocks(md);
    assert.equal(blocks.length, 1);
    assert.equal(blocks[0].type, 'code_snippet');
    assert.equal(blocks[0].title, 'calculate_pitch_trajectory');
    assert.equal(blocks[0].meta?.language, 'python');
    assert.equal(
      blocks[0].meta?.filePath,
      'backend/engine/pitching_engine/calculations.py'
    );
    assert.equal(blocks[0].meta?.lineNumber, '35');
    assert.equal(
      blocks[0].meta?.description,
      'Calculates aerodynamic Magnus drag and plate crossing coordinates.'
    );
    assert.equal(blocks[0].meta?.codeTheme, 'night-owl');
    assert.ok(blocks[0].content.includes('def calculate_pitch_trajectory'));
  });

  it('preserves attached heading as snippet title if snippet has no inline title', () => {
    const md = `
### Pitch Delivery Calculation

\`\`\`python file="calculations.py" line="42"
def calculate_pitch_delivery():
    pass
\`\`\`
`;

    const blocks = markdownToBlocks(md);
    assert.equal(blocks.length, 1);
    assert.equal(blocks[0].type, 'code_snippet');
    assert.equal(blocks[0].title, 'Pitch Delivery Calculation');
    assert.equal(blocks[0].meta?.filePath, 'calculations.py');
    assert.equal(blocks[0].meta?.lineNumber, '42');
  });

  it('does not hang on unlabeled fenced blocks or marker-like lines', () => {
    const md = `# Roadmap

\`\`\`
Phase 1 -> Phase 2
\`\`\`

#not-a-heading
| not a table
`;

    const blocks = markdownToBlocks(md);
    assert.ok(blocks.length > 0);
    assert.ok(
      blocks.some((block) => block.content.includes('Phase 1 -> Phase 2')),
      'unlabeled fenced content should be preserved'
    );
    assert.ok(
      blocks.some((block) => block.content.includes('#not-a-heading')),
      'marker-like lines should still be consumed'
    );
  });

  it('preserves nested checklist indentation and does not invent generic titles', () => {
    const md = `
#### Phase Checklist

- [x] Parent task
  - [ ] Nested task
    - [x] Deeply nested task
`;

    const blocks = markdownToBlocks(md);
    const checklist = blocks.find((block) => block.type === 'checklist');
    assert.ok(checklist);
    assert.equal(checklist.title, undefined);
    assert.ok(checklist.content.includes('\n  - [ ] Nested task'));
    assert.ok(checklist.content.includes('\n    - [x] Deeply nested task'));

    const roundTrip = blocksToMarkdown(blocks);
    assert.ok(roundTrip.includes('\n  - [ ] Nested task'));
    assert.ok(roundTrip.includes('\n    - [x] Deeply nested task'));
  });

  it('round-trips blocks to markdown and back faithfully', () => {
    const originalBlocks: DocumentBlock[] = [
      {
        id: '1',
        type: 'heading',
        content: 'System Specification',
        meta: { level: 1 },
      },
      {
        id: '2',
        type: 'flowchart',
        title: 'Microservices Flow',
        content: 'graph LR\n  A --> B',
      },
      {
        id: '3',
        type: 'checklist',
        title: 'Signoff Checklist',
        content: '- [x] Security audit passed\n- [ ] Load testing',
      },
      {
        id: '4',
        type: 'code_snippet',
        title: 'calculate_pitch_trajectory',
        content: 'def calculate_pitch_trajectory():\n    return 42',
        meta: {
          language: 'python',
          filePath: 'backend/engine/pitching_engine/calculations.py',
          lineNumber: '35',
          description: 'Calculates aerodynamic Magnus drag and plate crossing coordinates.',
          codeTheme: 'dracula',
        },
      },
    ];

    const markdown = blocksToMarkdown(originalBlocks);
    const parsedBlocks = markdownToBlocks(markdown);

    assert.equal(parsedBlocks.length, 4);
    assert.equal(parsedBlocks[0].type, 'heading');
    assert.equal(parsedBlocks[0].content, 'System Specification');
    assert.equal(parsedBlocks[1].type, 'flowchart');
    assert.equal(parsedBlocks[1].title, 'Microservices Flow');
    assert.equal(parsedBlocks[2].type, 'checklist');
    assert.equal(parsedBlocks[2].title, 'Signoff Checklist');
    assert.equal(parsedBlocks[3].type, 'code_snippet');
    assert.equal(parsedBlocks[3].title, 'calculate_pitch_trajectory');
    assert.equal(parsedBlocks[3].meta?.language, 'python');
    assert.equal(
      parsedBlocks[3].meta?.filePath,
      'backend/engine/pitching_engine/calculations.py'
    );
    assert.equal(parsedBlocks[3].meta?.lineNumber, '35');
    assert.equal(
      parsedBlocks[3].meta?.description,
      'Calculates aerodynamic Magnus drag and plate crossing coordinates.'
    );
    assert.equal(parsedBlocks[3].meta?.codeTheme, 'dracula');
  });
});

