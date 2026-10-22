import React from 'react';
import { ListTree } from 'lucide-react';
import {
  extractFlowchartNodes,
  isFlowchartChart,
  updateFlowchartDescription,
} from '../lib/flowchart';

interface FlowPointDescriptionsProps {
  chart: string;
  onChange: (chart: string) => void;
  compact?: boolean;
  className?: string;
}

export const FlowPointDescriptions: React.FC<FlowPointDescriptionsProps> = ({
  chart,
  onChange,
  compact = false,
  className = '',
}) => {
  if (!isFlowchartChart(chart)) return null;

  const nodes = extractFlowchartNodes(chart);

  if (nodes.length === 0) {
    return (
      <div
        className={`rounded-lg border border-dashed border-zinc-200 dark:border-zinc-800 px-3 py-2 text-[0.6875rem] text-zinc-500 dark:text-zinc-400 ${className}`}
      >
        Add labelled nodes to the diagram to attach descriptions to flow points.
      </div>
    );
  }

  return (
    <div
      className={`rounded-lg border border-zinc-200 dark:border-zinc-800 bg-white/70 dark:bg-zinc-950/40 overflow-hidden ${className}`}
    >
      <div className="flex items-center justify-between gap-2 px-3 py-2 border-b border-zinc-200/80 dark:border-zinc-800/80 bg-zinc-50/70 dark:bg-zinc-900/40">
        <div className="flex items-center gap-1.5 text-[0.6875rem] font-semibold uppercase tracking-wider text-zinc-600 dark:text-zinc-300">
          <ListTree className="w-3.5 h-3.5 text-purple-500" />
          <span>Flow point descriptions</span>
        </div>
        <span className="text-[0.625rem] font-mono text-zinc-400">
          {nodes.length} {nodes.length === 1 ? 'node' : 'nodes'}
        </span>
      </div>

      <div
        className={`space-y-1.5 p-2 ${
          compact ? 'max-h-44' : 'max-h-64'
        } overflow-y-auto`}
      >
        {nodes.map((node) => (
          <label
            key={node.id}
            className="grid grid-cols-1 sm:grid-cols-[minmax(110px,0.9fr)_1.6fr] gap-1.5 sm:items-center"
          >
            <div className="flex items-center gap-1.5 min-w-0">
              <span className="font-mono text-[0.625rem] px-1.5 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800 text-zinc-500 dark:text-zinc-400 border border-zinc-200 dark:border-zinc-700 flex-shrink-0">
                {node.id}
              </span>
              <span
                className="truncate text-[0.6875rem] text-zinc-700 dark:text-zinc-300"
                title={node.label}
              >
                {node.label || '(unnamed)'}
              </span>
            </div>

            <input
              type="text"
              value={node.description || ''}
              onChange={(event) =>
                onChange(
                  updateFlowchartDescription(chart, node.id, event.target.value)
                )
              }
              onBlur={(event) =>
                onChange(
                  updateFlowchartDescription(
                    chart,
                    node.id,
                    event.currentTarget.value.trim()
                  )
                )
              }
              placeholder="Describe this flow point..."
              className="w-full text-[0.6875rem] px-2 py-1 rounded border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-800 dark:text-zinc-200 placeholder:text-zinc-400 focus:outline-none focus:ring-1 focus:ring-purple-500"
            />
          </label>
        ))}
      </div>

      <p className="px-3 pb-2 text-[0.625rem] text-zinc-400 dark:text-zinc-500">
        Descriptions render beneath each node and persist as <code>%% desc</code>{' '}
        comments in the diagram source.
      </p>
    </div>
  );
};
