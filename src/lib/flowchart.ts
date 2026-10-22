export interface FlowchartNode {
  id: string;
  label: string;
  description?: string;
}

interface FlowchartDefinition extends FlowchartNode {
  lineIndex: number;
  start: number;
  end: number;
  open: string;
  close: string;
  quote: '"' | "'" | null;
  shape: string;
}

const SHAPES: Array<{ open: string; close: string; kind: string }> = [
  { open: '[[', close: ']]', kind: 'subroutine' },
  { open: '[(', close: ')]', kind: 'database' },
  { open: '((', close: '))', kind: 'circle' },
  { open: '{{', close: '}}', kind: 'hexagon' },
  { open: '([', close: '])', kind: 'stadium' },
  { open: '[/', close: '/]', kind: 'parallelogram' },
  { open: '[\\', close: '\\]', kind: 'parallelogram' },
  { open: '>', close: ']', kind: 'asymmetric' },
  { open: '[', close: ']', kind: 'rect' },
  { open: '(', close: ')', kind: 'rounded' },
  { open: '{', close: '}', kind: 'decision' },
];

const CANDIDATE_REGEX =
  /(^|[\s;&>|=~-])([A-Za-z0-9_][A-Za-z0-9_.-]*)/g;

const DESCRIPTION_COMMENT_REGEX =
  /^\s*%%\s*desc\s+([A-Za-z0-9_][A-Za-z0-9_.-]*)\s*:\s*(.*)$/i;

const DESCRIPTION_SPAN_REGEX =
  /<br\s*\/?>\s*(?:<span[^>]*mermaid-node-desc[^>]*>[\s\S]*?<\/span>|<i[^>]*mermaid-node-desc[^>]*>[\s\S]*?<\/i>|<em[^>]*mermaid-node-desc[^>]*>[\s\S]*?<\/em>)/gi;

function escapeHtml(value: string): string {
  const entities: Record<string, string> = {
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
    '[': '&#91;',
    ']': '&#93;',
    '{': '&#123;',
    '}': '&#125;',
    '(': '&#40;',
    ')': '&#41;',
    '|': '&#124;',
    '#': '&#35;',
    ';': '&#59;',
    '%': '&#37;',
    '\\': '&#92;',
  };
  return value.replace(/[&<>"'\[\]{}()|#;%\\]/g, (char) => entities[char] ?? char);
}

function decodeLabel(value: string): string {
  return value
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&#91;/g, '[')
    .replace(/&#93;/g, ']')
    .replace(/&#123;/g, '{')
    .replace(/&#125;/g, '}')
    .replace(/&#40;/g, '(')
    .replace(/&#41;/g, ')')
    .replace(/&#124;/g, '|')
    .replace(/&#35;/g, '#')
    .replace(/&#59;/g, ';')
    .replace(/&#37;/g, '%')
    .replace(/&#92;/g, '\\')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function isInsideEdgeLabel(line: string, index: number): boolean {
  let pipes = 0;
  for (let i = 0; i < index; i++) {
    if (line[i] === '|') pipes++;
  }
  return pipes % 2 === 1;
}

function parseDefinitionAt(
  line: string,
  idStart: number,
  id: string,
  lineIndex: number
): FlowchartDefinition | null {
  let openIndex = idStart + id.length;
  while (openIndex < line.length && /\s/.test(line[openIndex])) openIndex++;

  const shape = SHAPES.find((candidate) => line.startsWith(candidate.open, openIndex));
  if (!shape) return null;

  const contentStart = openIndex + shape.open.length;
  let labelEnd = contentStart;
  let quote: '"' | "'" | null = null;

  const firstChar = line[contentStart];
  if (firstChar === '"' || firstChar === "'") {
    quote = firstChar;
    let cursor = contentStart + 1;
    while (cursor < line.length) {
      if (line[cursor] === '\\' && line[cursor + 1] === quote) {
        cursor += 2;
        continue;
      }
      if (line[cursor] === quote) break;
      cursor++;
    }
    if (cursor >= line.length) return null;
    labelEnd = cursor;
    let closeIndex = cursor + 1;
    while (closeIndex < line.length && /\s/.test(line[closeIndex])) closeIndex++;
    if (!line.startsWith(shape.close, closeIndex)) return null;
    const label = decodeLabel(line.slice(contentStart + 1, labelEnd));
    return {
      id,
      label,
      lineIndex,
      start: idStart,
      end: closeIndex + shape.close.length,
      open: shape.open,
      close: shape.close,
      quote,
      shape: shape.kind,
    };
  }

  const closeIndex = line.indexOf(shape.close, contentStart);
  if (closeIndex === -1) return null;
  const label = decodeLabel(line.slice(contentStart, closeIndex));

  return {
    id,
    label,
    lineIndex,
    start: idStart,
    end: closeIndex + shape.close.length,
    open: shape.open,
    close: shape.close,
    quote,
    shape: shape.kind,
  };
}

function parseDefinitions(chart: string): FlowchartDefinition[] {
  if (!isFlowchartChart(chart)) return [];

  const lines = chart.split('\n');
  const definitions: FlowchartDefinition[] = [];

  lines.forEach((line, lineIndex) => {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('%%')) return;
    if (/^(subgraph|end|direction|classDef|class\s|style\s|linkStyle|click\s)/i.test(trimmed)) {
      return;
    }

    const regex = new RegExp(CANDIDATE_REGEX.source, 'g');
    let match: RegExpExecArray | null;
    let consumedUntil = 0;

    while ((match = regex.exec(line)) !== null) {
      const prefix = match[1];
      const id = match[2];
      const idStart = match.index + prefix.length;

      if (idStart < consumedUntil) {
        regex.lastIndex = consumedUntil;
        continue;
      }
      if (isInsideEdgeLabel(line, idStart)) {
        regex.lastIndex = idStart + id.length;
        continue;
      }

      const definition = parseDefinitionAt(line, idStart, id, lineIndex);
      if (!definition) {
        regex.lastIndex = idStart + id.length;
        continue;
      }

      definitions.push(definition);
      consumedUntil = definition.end;
      regex.lastIndex = definition.end;
    }
  });

  return definitions;
}

function extractDescriptions(chart: string): Map<string, string> {
  const descriptions = new Map<string, string>();
  for (const line of chart.split('\n')) {
    const match = line.match(DESCRIPTION_COMMENT_REGEX);
    if (match) {
      descriptions.set(match[1], match[2]);
    }
  }
  return descriptions;
}

export function isFlowchartChart(chart: string): boolean {
  return chart
    .split('\n')
    .some((line) => /^\s*(graph|flowchart)\s+/i.test(line));
}

export function extractFlowchartNodes(chart: string): FlowchartNode[] {
  const descriptions = extractDescriptions(chart);
  const seen = new Set<string>();
  const nodes: FlowchartNode[] = [];

  for (const definition of parseDefinitions(chart)) {
    if (seen.has(definition.id)) continue;
    seen.add(definition.id);
    nodes.push({
      id: definition.id,
      label: definition.label,
      description: descriptions.get(definition.id),
    });
  }

  return nodes;
}

export function updateFlowchartDescription(
  chart: string,
  nodeId: string,
  description: string
): string {
  const matcher = new RegExp(
    `^\\s*%%\\s*desc\\s+${escapeRegExp(nodeId)}\\s*:`,
    'i'
  );
  const lines = chart
    .split('\n')
    .filter((line) => !matcher.test(line));
  const cleaned = description.replace(/\r?\n/g, ' ');

  if (cleaned.length > 0) {
    lines.push(`%% desc ${nodeId}: ${cleaned}`);
  }

  return lines.join('\n');
}

export function applyFlowchartDescriptions(chart: string): string {
  if (!isFlowchartChart(chart)) return chart;

  const descriptions = extractDescriptions(chart);
  if (descriptions.size === 0) return chart;

  const definitions = parseDefinitions(chart);
  const lines = chart.split('\n');
  const byLine = new Map<number, FlowchartDefinition[]>();

  for (const definition of definitions) {
    if (!descriptions.has(definition.id)) continue;
    const list = byLine.get(definition.lineIndex) || [];
    list.push(definition);
    byLine.set(definition.lineIndex, list);
  }

  for (const [lineIndex, lineDefinitions] of byLine) {
    let line = lines[lineIndex];
    for (const definition of [...lineDefinitions].sort((a, b) => b.start - a.start)) {
      const description = descriptions.get(definition.id);
      if (!description || !description.trim()) continue;

      const cleanLabel = definition.label
        .replace(DESCRIPTION_SPAN_REGEX, '')
        .trim();
      const descriptionHtml = `<br/><i class=mermaid-node-desc>${escapeHtml(description.trim())}</i>`;
      const escapedLabel = cleanLabel
        .replace(/&/g, '&amp;')
        .replace(/\\/g, '&#92;')
        .replace(/"/g, '&quot;');
      const newLabel = `${escapedLabel}${descriptionHtml}`;
      const quotedLabel = `"${newLabel}"`;
      const replacement = `${definition.id}${definition.open}${quotedLabel}${definition.close}`;

      line =
        line.slice(0, definition.start) +
        replacement +
        line.slice(definition.end);
    }
    lines[lineIndex] = line;
  }

  return lines
    .filter((line) => !DESCRIPTION_COMMENT_REGEX.test(line))
    .join('\n');
}

export type FlowchartDirection = 'TD' | 'LR' | 'BT' | 'RL';
export type FlowchartNodeShape =
  | 'rect'
  | 'rounded'
  | 'decision'
  | 'database'
  | 'stadium'
  | 'circle'
  | 'subroutine'
  | 'hexagon'
  | 'parallelogram'
  | 'asymmetric';
export type FlowchartEdgeStyle = 'arrow' | 'line' | 'dotted' | 'thick';

export interface FlowchartModelNode {
  id: string;
  label: string;
  description?: string;
  shape: FlowchartNodeShape;
}

export interface FlowchartModelEdge {
  id: string;
  from: string;
  to: string;
  label: string;
  style: FlowchartEdgeStyle;
}

export interface FlowchartModel {
  direction: FlowchartDirection;
  nodes: FlowchartModelNode[];
  edges: FlowchartModelEdge[];
  hasAdvancedSyntax: boolean;
}

export const FLOWCHART_SHAPE_OPTIONS: Array<{
  value: FlowchartNodeShape;
  label: string;
}> = [
  { value: 'rect', label: 'Rectangle' },
  { value: 'rounded', label: 'Rounded' },
  { value: 'decision', label: 'Decision' },
  { value: 'database', label: 'Database' },
  { value: 'stadium', label: 'Start / End' },
  { value: 'circle', label: 'Circle' },
  { value: 'subroutine', label: 'Subroutine' },
  { value: 'hexagon', label: 'Hexagon' },
  { value: 'parallelogram', label: 'Data' },
  { value: 'asymmetric', label: 'Flag' },
];

export const FLOWCHART_DIRECTION_OPTIONS: Array<{
  value: FlowchartDirection;
  label: string;
}> = [
  { value: 'TD', label: 'Top to bottom' },
  { value: 'LR', label: 'Left to right' },
  { value: 'BT', label: 'Bottom to top' },
  { value: 'RL', label: 'Right to left' },
];

const SHAPE_BY_KIND: Record<string, { open: string; close: string }> = {};
for (const shape of SHAPES) {
  if (!SHAPE_BY_KIND[shape.kind]) {
    SHAPE_BY_KIND[shape.kind] = { open: shape.open, close: shape.close };
  }
}

const EDGE_PATTERN =
  /([A-Za-z0-9_][A-Za-z0-9_.-]*(?:\s*&\s*[A-Za-z0-9_][A-Za-z0-9_.-]*)*)\s*(?:(-->|---|-\.->|==>)\s*(?:\|([^|]*)\|)?|--\s+(.+?)\s+-->)\s*([A-Za-z0-9_][A-Za-z0-9_.-]*(?:\s*&\s*[A-Za-z0-9_][A-Za-z0-9_.-]*)*)/g;

function normalizeDirection(direction?: string): FlowchartDirection {
  const value = (direction || 'TD').toUpperCase();
  if (value === 'LR' || value === 'RL' || value === 'BT') return value;
  return 'TD';
}

function formatNodeLabel(label: string): string {
  const value = label.replace(/\r?\n/g, '<br/>');
  return `"${value
    .replace(/\\/g, '&#92;')
    .replace(/"/g, '&quot;')}"`;
}

function formatEdgeLabel(label: string): string {
  return label
    .replace(/&/g, '&amp;')
    .replace(/\[/g, '&#91;')
    .replace(/\]/g, '&#93;')
    .replace(/\{/g, '&#123;')
    .replace(/\}/g, '&#125;')
    .replace(/\(/g, '&#40;')
    .replace(/\)/g, '&#41;')
    .replace(/\|/g, '&#124;')
    .replace(/\r?\n/g, ' ');
}

function stripDefinitionsFromLine(
  line: string,
  definitions: FlowchartDefinition[]
): string {
  let result = line;
  for (const definition of [...definitions].sort((a, b) => b.start - a.start)) {
    result =
      result.slice(0, definition.start) +
      definition.id +
      result.slice(definition.end);
  }
  return result;
}

export function parseFlowchartModel(chart: string): FlowchartModel | null {
  if (!isFlowchartChart(chart)) return null;

  const lines = chart.split('\n');
  const directionMatch = chart.match(
    /^\s*(?:graph|flowchart)\s+(TD|TB|LR|RL|BT)\b/im
  );
  const direction = normalizeDirection(directionMatch?.[1]);
  const descriptions = extractDescriptions(chart);
  const definitions = parseDefinitions(chart);
  const nodes = new Map<string, FlowchartModelNode>();

  const ensureNode = (id: string) => {
    if (!nodes.has(id)) {
      nodes.set(id, {
        id,
        label: id,
        shape: 'rect',
        description: descriptions.get(id),
      });
    }
  };

  for (const definition of definitions) {
    if (nodes.has(definition.id)) continue;
    nodes.set(definition.id, {
      id: definition.id,
      label: definition.label,
      shape: (definition.shape as FlowchartNodeShape) || 'rect',
      description: descriptions.get(definition.id),
    });
  }

  const edges: FlowchartModelEdge[] = [];
  let edgeIndex = 0;

  lines.forEach((line, lineIndex) => {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('%%')) return;
    if (/^(subgraph|end|direction|classDef|class\s|style\s|linkStyle|click\s)/i.test(trimmed)) {
      return;
    }

    const lineDefinitions = definitions.filter(
      (definition) => definition.lineIndex === lineIndex
    );
    const simplified = stripDefinitionsFromLine(line, lineDefinitions);
    const regex = new RegExp(EDGE_PATTERN.source, 'g');
    let match: RegExpExecArray | null;

    while ((match = regex.exec(simplified)) !== null) {
      const sourceGroup = match[1];
      const operator = match[2] || '-->';
      const label = decodeLabel(match[3] ?? match[4] ?? '');
      const targetGroup = match[5];
      const style: FlowchartEdgeStyle =
        operator === '---'
          ? 'line'
          : operator === '-.->'
            ? 'dotted'
            : operator === '==>'
              ? 'thick'
              : 'arrow';

      const sources = sourceGroup
        .split('&')
        .map((value) => value.trim())
        .filter(Boolean);
      const targets = targetGroup
        .split('&')
        .map((value) => value.trim())
        .filter(Boolean);

      for (const from of sources) {
        for (const to of targets) {
          ensureNode(from);
          ensureNode(to);
          edges.push({
            id: `e${edgeIndex++}`,
            from,
            to,
            label,
            style,
          });
        }
      }
    }
  });

  const hasAdvancedSyntax = lines.some((line) => {
    const trimmed = line.trim();
    return (
      /^(subgraph|classDef|class\s|style\s|linkStyle|click\s)/i.test(trimmed) ||
      trimmed.startsWith('%%{') ||
      trimmed.includes('@{') ||
      trimmed.includes(':::') ||
      /<-->|o--o|x--x/.test(trimmed)
    );
  });

  return {
    direction,
    nodes: Array.from(nodes.values()),
    edges,
    hasAdvancedSyntax,
  };
}

export function serializeFlowchartModel(model: FlowchartModel): string {
  const lines: string[] = [`graph ${model.direction}`];

  for (const node of model.nodes) {
    const shape = SHAPE_BY_KIND[node.shape] || SHAPE_BY_KIND.rect;
    lines.push(
      `    ${node.id}${shape.open}${formatNodeLabel(node.label)}${shape.close}`
    );
  }

  for (const edge of model.edges) {
    const operator =
      edge.style === 'line'
        ? '---'
        : edge.style === 'dotted'
          ? '-.->'
          : edge.style === 'thick'
            ? '==>'
            : '-->';
    const label = formatEdgeLabel(edge.label);
    const labelPart = label.length > 0 ? `|${label}|` : '';
    lines.push(`    ${edge.from} ${operator}${labelPart} ${edge.to}`);
  }

  for (const node of model.nodes) {
    if (node.description && node.description.length > 0) {
      lines.push(
        `%% desc ${node.id}: ${node.description.replace(/\r?\n/g, ' ')}`
      );
    }
  }

  return lines.join('\n');
}

export function createFlowchartNodeId(nodes: FlowchartModelNode[]): string {
  const ids = new Set(nodes.map((node) => node.id));
  let index = 1;
  while (ids.has(`n${index}`)) index++;
  return `n${index}`;
}
