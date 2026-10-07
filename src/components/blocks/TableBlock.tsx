import React from 'react';
import { Plus, Trash2, Sparkles } from 'lucide-react';

interface TableBlockProps {
  content: string;
  isRenderMode?: boolean;
  onChange: (newContent: string) => void;
}

const PRESETS = [
  {
    id: 'evaluation-matrix',
    label: 'Evaluation Matrix',
    table: `| Evaluation Metric | Option A (Chosen) | Option B (Alternative) |
| :--- | :--- | :--- |
| **Read/Write Latency** | < 1ms embedded IPC | 15-35ms network RTT |
| **Operational Overhead** | Zero daemon | Containerized |
| **Data Integrity** | ACID WAL mode | Remote TCP |`,
  },
  {
    id: 'api-endpoints',
    label: 'API Endpoints',
    table: `| Method | Endpoint | Description | Auth |
| :--- | :--- | :--- | :--- |
| POST | /api/v1/auth/login | Authenticate user & issue JWT | No |
| GET | /api/v1/documents | List project documents | Bearer |
| PUT | /api/v1/documents/:id | Update document record | Bearer |`,
  },
  {
    id: 'sla-metrics',
    label: 'SLA Matrix',
    table: `| Service Tier | Target Availability | RPO | RTO |
| :--- | :--- | :--- | :--- |
| Core Persistence | 99.95% | 0s (WAL) | < 100ms |
| Background Jobs | 99.5% | < 5s Queue | < 1m |`,
  },
];

function parseTable(raw: string): { headers: string[]; rows: string[][] } {
  const lines = raw.split('\n').filter((l) => l.trim().startsWith('|'));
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
      .map((c) => c.trim());

  const headers = parseRow(lines[0]);
  const dataLines = lines.slice(1).filter((l) => !l.includes('---'));
  const rows = dataLines.map(parseRow);

  return { headers, rows };
}

function serializeTable(headers: string[], rows: string[][]): string {
  const headerLine = `| ${headers.join(' | ')} |`;
  const separatorLine = `| ${headers.map(() => ':---').join(' | ')} |`;
  const rowLines = rows.map((r) => {
    const padded = headers.map((_, i) => r[i] || '');
    return `| ${padded.join(' | ')} |`;
  });
  return [headerLine, separatorLine, ...rowLines].join('\n');
}

export const TableBlock: React.FC<TableBlockProps> = ({
  content,
  isRenderMode = false,
  onChange,
}) => {
  const { headers, rows } = parseTable(content);

  const handleHeaderChange = (index: number, val: string) => {
    const newHeaders = [...headers];
    newHeaders[index] = val;
    onChange(serializeTable(newHeaders, rows));
  };

  const handleCellChange = (rIdx: number, cIdx: number, val: string) => {
    const newRows = rows.map((row, i) => {
      if (i !== rIdx) return row;
      const updatedRow = [...row];
      updatedRow[cIdx] = val;
      return updatedRow;
    });
    onChange(serializeTable(headers, newRows));
  };

  const handleAddColumn = () => {
    const newHeaders = [...headers, `Column ${headers.length + 1}`];
    const newRows = rows.map((r) => [...r, '']);
    onChange(serializeTable(newHeaders, newRows));
  };

  const handleDeleteColumn = (colIdx: number) => {
    if (headers.length <= 1) return;
    const newHeaders = headers.filter((_, i) => i !== colIdx);
    const newRows = rows.map((r) => r.filter((_, i) => i !== colIdx));
    onChange(serializeTable(newHeaders, newRows));
  };

  const handleAddRow = () => {
    const newRow = headers.map(() => '');
    onChange(serializeTable(headers, [...rows, newRow]));
  };

  const handleDeleteRow = (rowIdx: number) => {
    const newRows = rows.filter((_, i) => i !== rowIdx);
    onChange(serializeTable(headers, newRows));
  };

  // In publication rendering mode: clean static table with polished borders
  if (isRenderMode) {
    return (
      <div className="overflow-x-auto my-2 rounded-xl border border-zinc-200 dark:border-zinc-800">
        <table className="w-full text-left text-xs border-collapse">
          <thead>
            <tr className="bg-zinc-50 dark:bg-zinc-900 border-b border-zinc-200 dark:border-zinc-800">
              {headers.map((h, cIdx) => (
                <th
                  key={cIdx}
                  className="px-3 py-2 border-r border-zinc-200 dark:border-zinc-800 last:border-r-0 font-bold text-zinc-900 dark:text-zinc-100"
                >
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, rIdx) => (
              <tr
                key={rIdx}
                className="border-b border-zinc-100 dark:border-zinc-800/80 last:border-b-0 hover:bg-zinc-50/40 dark:hover:bg-zinc-900/30"
              >
                {headers.map((_, cIdx) => (
                  <td
                    key={cIdx}
                    className="px-3 py-2 border-r border-zinc-200 dark:border-zinc-800 last:border-r-0 text-zinc-700 dark:text-zinc-300"
                  >
                    {row[cIdx] || ''}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      {/* Presets & Controls */}
      <div className="flex flex-wrap items-center justify-between gap-1.5 pb-1 opacity-80 hover:opacity-100 transition-opacity">
        <div className="flex items-center gap-1 flex-wrap">
          <span className="text-[10px] font-medium text-zinc-400 flex items-center gap-1">
            <Sparkles className="w-2.5 h-2.5 text-cyan-500" /> Presets:
          </span>
          {PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => onChange(p.table)}
              className="text-[10px] px-1.5 py-0.5 rounded border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 hover:text-cyan-600 font-medium transition"
            >
              {p.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={handleAddColumn}
            className="flex items-center gap-1 text-[10px] px-2 py-0.5 rounded border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-300 transition"
          >
            <Plus className="w-2.5 h-2.5 text-cyan-500" />
            <span>Col</span>
          </button>
          <button
            type="button"
            onClick={handleAddRow}
            className="flex items-center gap-1 text-[10px] px-2 py-0.5 rounded border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-300 transition"
          >
            <Plus className="w-2.5 h-2.5 text-cyan-500" />
            <span>Row</span>
          </button>
        </div>
      </div>

      {/* Interactive Table Grid */}
      <div className="overflow-x-auto rounded-lg border border-zinc-200 dark:border-zinc-800">
        <table className="w-full text-left text-xs border-collapse">
          <thead>
            <tr className="bg-zinc-50 dark:bg-zinc-900 border-b border-zinc-200 dark:border-zinc-800">
              {headers.map((h, cIdx) => (
                <th key={cIdx} className="p-2 border-r border-zinc-200 dark:border-zinc-800 min-w-[120px]">
                  <div className="flex items-center justify-between gap-1">
                    <input
                      type="text"
                      value={h}
                      onChange={(e) => handleHeaderChange(cIdx, e.target.value)}
                      className="font-bold text-zinc-900 dark:text-zinc-100 bg-transparent border-0 focus:ring-0 focus:outline-none w-full"
                    />
                    {headers.length > 1 && (
                      <button
                        type="button"
                        onClick={() => handleDeleteColumn(cIdx)}
                        className="text-zinc-400 hover:text-rose-500 p-0.5 rounded opacity-50 hover:opacity-100"
                        title="Delete column"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                </th>
              ))}
              <th className="w-8 p-1"></th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row, rIdx) => (
              <tr
                key={rIdx}
                className="border-b border-zinc-100 dark:border-zinc-800/80 hover:bg-zinc-50/50 dark:hover:bg-zinc-800/30 group"
              >
                {headers.map((_, cIdx) => (
                  <td key={cIdx} className="p-1.5 border-r border-zinc-200 dark:border-zinc-800">
                    <input
                      type="text"
                      value={row[cIdx] || ''}
                      onChange={(e) => handleCellChange(rIdx, cIdx, e.target.value)}
                      className="w-full text-zinc-800 dark:text-zinc-200 bg-transparent border-0 focus:ring-0 focus:outline-none px-1 py-0.5"
                      placeholder="Value..."
                    />
                  </td>
                ))}
                <td className="p-1 text-center">
                  <button
                    type="button"
                    onClick={() => handleDeleteRow(rIdx)}
                    className="opacity-0 group-hover:opacity-100 p-1 text-zinc-400 hover:text-rose-500 transition"
                    title="Delete row"
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
