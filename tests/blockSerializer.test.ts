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
      'heading',
      'text',
    ] as const;

    for (const type of types) {
      const block = createDefaultBlock(type);
      assert.equal(block.type, type);
      assert.ok(block.id);
      assert.ok(block.content);
    }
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
    ];

    const markdown = blocksToMarkdown(originalBlocks);
    const parsedBlocks = markdownToBlocks(markdown);

    assert.equal(parsedBlocks.length, 3);
    assert.equal(parsedBlocks[0].type, 'heading');
    assert.equal(parsedBlocks[0].content, 'System Specification');
    assert.equal(parsedBlocks[1].type, 'flowchart');
    assert.equal(parsedBlocks[1].title, 'Microservices Flow');
    assert.equal(parsedBlocks[2].type, 'checklist');
    assert.equal(parsedBlocks[2].title, 'Signoff Checklist');
  });
});

