import type { DocumentFrontmatter } from '@/types/vault';

/**
 * Lightweight, robust frontmatter parser for extracting YAML blocks from Markdown
 */
export function extractFrontmatter(markdown: string): {
  frontmatter: DocumentFrontmatter;
  rawYaml: string;
  body: string;
} {
  const frontmatterRegex = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/;
  const match = markdown.match(frontmatterRegex);

  if (!match) {
    return { frontmatter: {}, rawYaml: '', body: markdown };
  }

  const rawYaml = match[1];
  const body = markdown.slice(match[0].length);
  const frontmatter: DocumentFrontmatter = {};

  let currentKey = '';
  let inArray = false;

  const lines = rawYaml.split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;

    // Handle YAML array items (- item)
    if (trimmed.startsWith('- ') && inArray && currentKey) {
      const itemVal = trimmed.substring(2).trim().replace(/^['"](.*)['"]$/, '$1');
      if (!Array.isArray(frontmatter[currentKey])) {
        frontmatter[currentKey] = [];
      }
      (frontmatter[currentKey] as string[]).push(itemVal);
      continue;
    }

    // Handle key: value or key:
    const colonIdx = trimmed.indexOf(':');
    if (colonIdx !== -1) {
      const key = trimmed.slice(0, colonIdx).trim();
      const valStr = trimmed.slice(colonIdx + 1).trim();

      currentKey = key;

      if (!valStr) {
        // Multi-line list starting next
        inArray = true;
        frontmatter[key] = [];
      } else if (valStr.startsWith('[') && valStr.endsWith(']')) {
        // Inline array: [a, b, c]
        const items = valStr
          .slice(1, -1)
          .split(',')
          .map((s) => s.trim().replace(/^['"](.*)['"]$/, '$1'))
          .filter(Boolean);
        frontmatter[key] = items;
        inArray = false;
      } else {
        inArray = false;
        const unquoted = valStr.replace(/^['"](.*)['"]$/, '$1');
        if (unquoted === 'true') {
          frontmatter[key] = true;
        } else if (unquoted === 'false') {
          frontmatter[key] = false;
        } else if (!Number.isNaN(Number(unquoted)) && unquoted !== '') {
          frontmatter[key] = Number(unquoted);
        } else {
          frontmatter[key] = unquoted;
        }
      }
    }
  }

  return { frontmatter, rawYaml, body };
}

/**
 * Sanitizes tag string: trims, lowercases, replaces whitespace with hyphen, strips illegal characters
 */
export function sanitizeTag(rawTag: string): string {
  return rawTag
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '-')
    .replace(/[^a-z0-9_\-.]/g, '')
    .replace(/^-+|-+$/g, '');
}

/**
 * Updates or inserts the `tags` array in the Markdown YAML frontmatter directly.
 * If frontmatter does not exist, prepends a clean YAML frontmatter block.
 * Preserves all other frontmatter attributes (status, title, version, etc.) and the body text.
 */
export function updateFrontmatterTags(
  markdown: string,
  newTags: string[],
  defaultTitle: string = 'Untitled Document'
): string {
  const frontmatterRegex = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/;
  const match = markdown.match(frontmatterRegex);

  // Clean and deduplicate tags
  const sanitizedList: string[] = [];
  for (const t of newTags) {
    const clean = sanitizeTag(t);
    if (clean && !sanitizedList.includes(clean)) {
      sanitizedList.push(clean);
    }
  }

  const tagsLine = `tags: [${sanitizedList.join(', ')}]`;

  // Case 1: No existing frontmatter header
  if (!match) {
    const cleanTitle = defaultTitle.trim() || 'Untitled Document';
    const header = `---\ntitle: ${cleanTitle}\n${tagsLine}\n---\n\n`;
    return header + markdown;
  }

  // Case 2: Frontmatter header exists
  const rawYaml = match[1];
  const body = markdown.slice(match[0].length);
  const lines = rawYaml.split(/\r?\n/);

  let tagStartIdx = -1;
  let tagEndIdx = -1;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (tagStartIdx === -1) {
      if (/^tags\s*:/i.test(line)) {
        tagStartIdx = i;
        tagEndIdx = i;
      }
    } else {
      // Check if following lines are part of multiline array list (- tag)
      if (/^\s+(-|\w)/.test(line)) {
        tagEndIdx = i;
      } else {
        break;
      }
    }
  }

  let updatedLines: string[];
  if (tagStartIdx !== -1) {
    // Replace the tags line and any subsequent array item lines
    updatedLines = [
      ...lines.slice(0, tagStartIdx),
      tagsLine,
      ...lines.slice(tagEndIdx + 1),
    ];
  } else {
    // Append tagsLine to the end of frontmatter
    const cleaned = [...lines];
    while (cleaned.length > 0 && cleaned[cleaned.length - 1].trim() === '') {
      cleaned.pop();
    }
    updatedLines = [...cleaned, tagsLine];
  }

  return `---\n${updatedLines.join('\n')}\n---\n${body}`;
}

/**
 * Synchronizes title change with frontmatter YAML block if title is present in frontmatter
 */
export function updateFrontmatterTitle(
  markdown: string,
  newTitle: string
): string {
  const frontmatterRegex = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/;
  const match = markdown.match(frontmatterRegex);

  if (!match) return markdown;

  const rawYaml = match[1];
  const body = markdown.slice(match[0].length);
  const lines = rawYaml.split(/\r?\n/);

  const cleanTitle = newTitle.trim() || 'Untitled Document';
  const titleLine = `title: ${cleanTitle.replace(/[:#]/g, ' -')}`;

  let titleIdx = -1;
  for (let i = 0; i < lines.length; i++) {
    if (/^title\s*:/i.test(lines[i])) {
      titleIdx = i;
      break;
    }
  }

  let updatedLines: string[];
  if (titleIdx !== -1) {
    updatedLines = [...lines];
    updatedLines[titleIdx] = titleLine;
  } else {
    updatedLines = [titleLine, ...lines];
  }

  return `---\n${updatedLines.join('\n')}\n---\n${body}`;
}
