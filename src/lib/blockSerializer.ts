import { type BlockType, type DocumentBlock } from '../types/blocks';

function generateId(): string {
  return 'b_' + Math.random().toString(36).substring(2, 9);
}

/**
 * Creates a pre-populated default block with ready-to-use foundation content.
 */
export function createDefaultBlock(type: BlockType): DocumentBlock {
  const id = generateId();

  switch (type) {
    case 'flowchart':
      return {
        id,
        type: 'flowchart',
        title: 'System Architecture Flowchart',
        content: `graph TD
    Client[Web Client] -->|HTTPS REST| Gateway[API Gateway]
    Gateway --> Service[Core Service]
    Service --> DB[(SQLite WAL DB)]`,
        meta: { preset: 'client-server' },
      };

    case 'sequence':
      return {
        id,
        type: 'sequence',
        title: 'Sequence Flow Diagram',
        content: `sequenceDiagram
    autonumber
    actor User
    participant App as Web Client
    participant API as Core Server
    participant DB as SQLite WAL
    User->>App: Action / Request
    App->>API: POST /api/data
    API->>DB: Atomic Transaction
    DB-->>API: 200 OK Result
    API-->>App: JSON Response`,
        meta: { preset: 'api-flow' },
      };

    case 'directory_tree':
      return {
        id,
        type: 'directory_tree',
        title: 'Directory Hierarchy',
        content: `├── src/
│   ├── components/       # Visual UI blocks & layouts
│   ├── lib/              # Core DB & storage utilities
│   └── types/            # TypeScript schema contracts
├── tests/                # Automated regression test suites
└── package.json          # Dependencies & build scripts`,
      };

    case 'checklist':
      return {
        id,
        type: 'checklist',
        title: 'Engineering Verification Checklist',
        content: `- [x] Architecture topology validated
- [x] Database transactions configured with WAL mode
- [ ] Automated end-to-end regression tests written
- [ ] Production rollback triggers documented`,
      };

    case 'table':
      return {
        id,
        type: 'table',
        title: 'Evaluation Matrix',
        content: `| Evaluation Metric | Option A (Chosen) | Option B (Alternative) |
| :--- | :--- | :--- |
| **Read/Write Latency** | < 1ms embedded | 15-35ms network |
| **Operational Overhead** | Zero daemon | Containerized |
| **Data Integrity** | ACID WAL mode | Remote TCP |`,
      };

    case 'callout':
      return {
        id,
        type: 'callout',
        title: 'Architecture Insight',
        content: 'State the core technical decision, failure safeguards, and why alternative approaches were rejected.',
        meta: { tone: 'info' },
      };

    case 'masked_env':
      return {
        id,
        type: 'masked_env',
        title: 'Environment Configuration (.env)',
        content: `PORT=3000
DATABASE_URL="data/vault.db"
API_SECRET_KEY="sk_live_encrypted_production_key"`,
      };

    case 'heading':
      return {
        id,
        type: 'heading',
        content: 'Section Heading',
        meta: { level: 2 },
      };

    case 'text':
    default:
      return {
        id,
        type: 'text',
        content: 'Describe the engineering context, design decisions, and system requirements here.',
      };
  }
}

/**
 * Parses raw markdown into an array of typed visual blocks.
 */
export function markdownToBlocks(contentMd: string): DocumentBlock[] {
  if (!contentMd || !contentMd.trim()) {
    return [createDefaultBlock('text')];
  }

  // Strip frontmatter if present
  let body = contentMd;
  const fmMatch = contentMd.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/);
  if (fmMatch) {
    body = contentMd.slice(fmMatch[0].length);
  }

  const blocks: DocumentBlock[] = [];
  const lines = body.split(/\r?\n/);
  let i = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    // Skip empty lines between blocks
    if (!trimmed) {
      i++;
      continue;
    }

    // 1. Mermaid code block (Flowchart or Sequence)
    if (trimmed.startsWith('```mermaid')) {
      const codeLines: string[] = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        codeLines.push(lines[i]);
        i++;
      }
      i++; // skip closing ```
      const chartCode = codeLines.join('\n').trim();
      const isSequence = chartCode.includes('sequenceDiagram');

      blocks.push({
        id: generateId(),
        type: isSequence ? 'sequence' : 'flowchart',
        title: isSequence ? 'Sequence Flow Diagram' : 'Architecture Flowchart',
        content: chartCode,
      });
      continue;
    }

    // 2. Masked .env block
    if (trimmed.startsWith('```env')) {
      const envLines: string[] = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        envLines.push(lines[i]);
        i++;
      }
      i++; // skip closing ```
      blocks.push({
        id: generateId(),
        type: 'masked_env',
        title: 'Environment Variables (.env)',
        content: envLines.join('\n').trim(),
      });
      continue;
    }

    // 3. Directory tree code block or raw tree
    if (trimmed.startsWith('```') && (trimmed.includes('tree') || trimmed.includes('bash') || trimmed.includes('text'))) {
      const treeLines: string[] = [];
      i++;
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        treeLines.push(lines[i]);
        i++;
      }
      i++; // skip closing ```
      const text = treeLines.join('\n');
      if (text.includes('├──') || text.includes('└──') || text.includes('│')) {
        blocks.push({
          id: generateId(),
          type: 'directory_tree',
          title: 'Directory Hierarchy',
          content: text.trim(),
        });
        continue;
      } else {
        blocks.push({
          id: generateId(),
          type: 'text',
          content: '```\n' + text + '\n```',
        });
        continue;
      }
    }

    // 4. Callout (> [!NOTE], > [!TIP], > [!WARNING], > [!IMPORTANT], > [!CAUTION])
    if (trimmed.startsWith('>')) {
      const calloutLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        const cleaned = lines[i].replace(/^>\s?/, '');
        calloutLines.push(cleaned);
        i++;
      }
      const rawCallout = calloutLines.join('\n').trim();
      let tone = 'info';
      let content = rawCallout;

      const toneMatch = rawCallout.match(/^\[!(NOTE|TIP|IMPORTANT|WARNING|CAUTION)\]\s*(.*)/i);
      if (toneMatch) {
        const typeStr = toneMatch[1].toUpperCase();
        tone = typeStr === 'WARNING' || typeStr === 'CAUTION' ? 'warning' : typeStr === 'TIP' ? 'tip' : 'info';
        content = (toneMatch[2] ? toneMatch[2] + '\n' : '') + rawCallout.slice(toneMatch[0].length).trim();
      }

      blocks.push({
        id: generateId(),
        type: 'callout',
        title: tone === 'warning' ? 'Warning / Accepted Debt' : tone === 'tip' ? 'Engineering Tip' : 'Architecture Insight',
        content: content.trim(),
        meta: { tone },
      });
      continue;
    }

    // Raw directory tree lines without code fences
    if (trimmed.startsWith('├──') || trimmed.startsWith('└──') || (trimmed.startsWith('│') && (trimmed.includes('├──') || trimmed.includes('└──')))) {
      const treeLines: string[] = [];
      while (
        i < lines.length &&
        lines[i].trim() &&
        (lines[i].includes('├──') || lines[i].includes('└──') || lines[i].includes('│') || lines[i].includes('─'))
      ) {
        treeLines.push(lines[i]);
        i++;
      }
      blocks.push({
        id: generateId(),
        type: 'directory_tree',
        title: 'Directory Hierarchy',
        content: treeLines.join('\n'),
      });
      continue;
    }

    // 5. Headings (# H1, ## H2, ### H3)
    const headingMatch = line.match(/^(#{1,3})\s+(.*)$/);
    if (headingMatch) {
      const level = headingMatch[1].length;
      const headingText = headingMatch[2].trim();

      // Check if this heading is an introductory title for a subsequent block
      let peek = i + 1;
      while (peek < lines.length && !lines[peek].trim()) {
        peek++;
      }

      if (peek < lines.length) {
        const nextTrimmed = lines[peek].trim();

        // If next block is mermaid
        if (nextTrimmed.startsWith('```mermaid')) {
          i = peek + 1;
          const codeLines: string[] = [];
          while (i < lines.length && !lines[i].trim().startsWith('```')) {
            codeLines.push(lines[i]);
            i++;
          }
          i++; // skip closing ```
          const chartCode = codeLines.join('\n').trim();
          const isSequence = chartCode.includes('sequenceDiagram');
          blocks.push({
            id: generateId(),
            type: isSequence ? 'sequence' : 'flowchart',
            title: headingText,
            content: chartCode,
          });
          continue;
        }

        // If next block is env
        if (nextTrimmed.startsWith('```env')) {
          i = peek + 1;
          const envLines: string[] = [];
          while (i < lines.length && !lines[i].trim().startsWith('```')) {
            envLines.push(lines[i]);
            i++;
          }
          i++; // skip closing ```
          blocks.push({
            id: generateId(),
            type: 'masked_env',
            title: headingText,
            content: envLines.join('\n').trim(),
          });
          continue;
        }

        // If next block is directory tree fence
        if (nextTrimmed.startsWith('```') && (nextTrimmed.includes('tree') || nextTrimmed.includes('bash') || nextTrimmed.includes('text'))) {
          let tempIdx = peek + 1;
          const treeLines: string[] = [];
          while (tempIdx < lines.length && !lines[tempIdx].trim().startsWith('```')) {
            treeLines.push(lines[tempIdx]);
            tempIdx++;
          }
          const text = treeLines.join('\n');
          if (text.includes('├──') || text.includes('└──') || text.includes('│')) {
            i = tempIdx + 1;
            blocks.push({
              id: generateId(),
              type: 'directory_tree',
              title: headingText,
              content: text.trim(),
            });
            continue;
          }
        }

        // If next block is checklist
        if (/^[-*+]\s+\[[ xX]\]/.test(nextTrimmed)) {
          i = peek;
          const checkLines: string[] = [];
          while (i < lines.length && /^[-*+]\s+\[[ xX]\]/.test(lines[i].trim())) {
            checkLines.push(lines[i].trim());
            i++;
          }
          blocks.push({
            id: generateId(),
            type: 'checklist',
            title: headingText,
            content: checkLines.join('\n'),
          });
          continue;
        }

        // If next block is table
        if (nextTrimmed.startsWith('|') && nextTrimmed.endsWith('|')) {
          i = peek;
          const tableLines: string[] = [];
          while (i < lines.length && lines[i].trim().startsWith('|') && lines[i].trim().endsWith('|')) {
            tableLines.push(lines[i].trim());
            i++;
          }
          blocks.push({
            id: generateId(),
            type: 'table',
            title: headingText,
            content: tableLines.join('\n'),
          });
          continue;
        }
      }

      // Otherwise, standalone heading block
      blocks.push({
        id: generateId(),
        type: 'heading',
        content: headingText,
        meta: { level },
      });
      i++;
      continue;
    }

    // 6. Checklist (- [ ] or - [x])
    if (/^[-*+]\s+\[[ xX]\]/.test(trimmed)) {
      const checkLines: string[] = [];
      while (i < lines.length && /^[-*+]\s+\[[ xX]\]/.test(lines[i].trim())) {
        checkLines.push(lines[i].trim());
        i++;
      }
      blocks.push({
        id: generateId(),
        type: 'checklist',
        title: 'Checklist',
        content: checkLines.join('\n'),
      });
      continue;
    }

    // 7. Markdown Table (| ... |)
    if (trimmed.startsWith('|') && trimmed.endsWith('|')) {
      const tableLines: string[] = [];
      while (i < lines.length && lines[i].trim().startsWith('|') && lines[i].trim().endsWith('|')) {
        tableLines.push(lines[i].trim());
        i++;
      }
      blocks.push({
        id: generateId(),
        type: 'table',
        title: 'Table',
        content: tableLines.join('\n'),
      });
      continue;
    }

    // 8. Plain paragraph text / notes
    const textLines: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() &&
      !lines[i].trim().startsWith('```') &&
      !lines[i].trim().startsWith('#') &&
      !lines[i].trim().startsWith('>') &&
      !lines[i].trim().startsWith('|') &&
      !/^[-*+]\s+\[[ xX]\]/.test(lines[i].trim())
    ) {
      textLines.push(lines[i]);
      i++;
    }

    if (textLines.length > 0) {
      blocks.push({
        id: generateId(),
        type: 'text',
        content: textLines.join('\n'),
      });
    }
  }

  return blocks.length > 0 ? blocks : [createDefaultBlock('text')];
}

/**
 * Compiles visual blocks back into standard GitHub-flavored Markdown.
 */
export function blocksToMarkdown(blocks: DocumentBlock[], frontmatter?: string): string {
  const parts: string[] = [];

  if (frontmatter && frontmatter.trim()) {
    parts.push(frontmatter.trim());
    parts.push('');
  }

  for (const block of blocks) {
    switch (block.type) {
      case 'heading': {
        const level = block.meta?.level || 2;
        const prefix = '#'.repeat(level);
        parts.push(`${prefix} ${block.content.trim()}`);
        parts.push('');
        break;
      }

      case 'flowchart':
      case 'sequence': {
        if (block.title) {
          parts.push(`### ${block.title}`);
          parts.push('');
        }
        parts.push('```mermaid\n' + block.content.trim() + '\n```');
        parts.push('');
        break;
      }

      case 'directory_tree': {
        if (block.title) {
          parts.push(`### ${block.title}`);
          parts.push('');
        }
        parts.push('```tree\n' + block.content.trim() + '\n```');
        parts.push('');
        break;
      }

      case 'checklist': {
        if (block.title) {
          parts.push(`### ${block.title}`);
          parts.push('');
        }
        parts.push(block.content.trim());
        parts.push('');
        break;
      }

      case 'table': {
        if (block.title) {
          parts.push(`### ${block.title}`);
          parts.push('');
        }
        parts.push(block.content.trim());
        parts.push('');
        break;
      }

      case 'callout': {
        const tone = (block.meta?.tone || 'info').toUpperCase();
        const header = `> [!${tone === 'WARNING' ? 'WARNING' : tone === 'TIP' ? 'TIP' : 'NOTE'}]`;
        const bodyLines = block.content.trim().split('\n').map((l) => `> ${l}`).join('\n');
        parts.push(`${header}\n${bodyLines}`);
        parts.push('');
        break;
      }

      case 'masked_env': {
        if (block.title) {
          parts.push(`### ${block.title}`);
          parts.push('');
        }
        parts.push('```env\n' + block.content.trim() + '\n```');
        parts.push('');
        break;
      }

      case 'text':
      default: {
        if (block.content.trim()) {
          parts.push(block.content.trim());
          parts.push('');
        }
        break;
      }
    }
  }

  return parts.join('\n').trim() + '\n';
}

