export interface ParsedTable {
  headers: string[];
  rows: string[][];
}

/**
 * Removes only the single space that the table serializer places around a
 * cell delimiter. Any additional spaces are user-authored and must survive
 * the round-trip so titles like "Option A " can be typed normally.
 */
export function stripDelimiterPadding(cell: string): string {
  const start = cell.startsWith(' ') ? 1 : 0;
  const end =
    cell.endsWith(' ') && cell.length > start ? cell.length - 1 : cell.length;
  return cell.slice(start, end);
}

export function parseTable(raw: string): ParsedTable {
  const lines = raw.split('\n').filter((line) => line.trim().startsWith('|'));
  if (lines.length < 2) {
    return {
      headers: ['Metric / Feature', 'Option A', 'Option B'],
      rows: [['Latency', 'Fast', 'Moderate']],
    };
  }

  const parseRow = (line: string) =>
    line
      .trim()
      .replace(/^\|/, '')
      .replace(/\|$/, '')
      .split('|')
      .map(stripDelimiterPadding);

  const headers = parseRow(lines[0]);
  const dataLines = lines.slice(1).filter((line) => !line.includes('---'));
  const rows = dataLines.map(parseRow);

  return { headers, rows };
}

export function serializeTable(headers: string[], rows: string[][]): string {
  const headerLine = `| ${headers.join(' | ')} |`;
  const separatorLine = `| ${headers.map(() => ':---').join(' | ')} |`;
  const rowLines = rows.map((row) => {
    const padded = headers.map((_, index) => row[index] || '');
    return `| ${padded.join(' | ')} |`;
  });
  return [headerLine, separatorLine, ...rowLines].join('\n');
}
