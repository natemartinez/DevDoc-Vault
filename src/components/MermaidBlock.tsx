import React, { useEffect, useId, useState } from 'react';
import mermaid from 'mermaid';
import { AlertCircle, Copy, Check, Edit3, Maximize2, Layers } from 'lucide-react';
import { MermaidModal } from './MermaidModal';
import { applyFlowchartDescriptions } from '../lib/flowchart';

interface MermaidBlockProps {
  chart: string;
  onSaveChart?: (newChart: string) => void;
  borderless?: boolean;
  readOnly?: boolean;
}

mermaid.initialize({
  startOnLoad: false,
  theme: 'neutral',
  securityLevel: 'loose',
  fontFamily: 'inherit',
});

export const MermaidBlock: React.FC<MermaidBlockProps> = ({
  chart,
  onSaveChart,
  borderless = false,
  readOnly = false,
}) => {
  const uniqueId = useId().replace(/[^a-zA-Z0-9]/g, '_');
  const [svg, setSvg] = useState<string>('');
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [isEditorOpen, setIsEditorOpen] = useState(false);

  useEffect(() => {
    let isMounted = true;
    setError(null);

    const timer = setTimeout(async () => {
      if (!chart.trim()) {
        if (isMounted) setSvg('');
        return;
      }

      try {
        const id = `mermaid_${uniqueId}_${Math.floor(Math.random() * 10000)}`;
        const renderableChart = applyFlowchartDescriptions(chart.trim());
        const { svg: renderedSvg } = await mermaid.render(id, renderableChart);
        if (isMounted) {
          setSvg(renderedSvg);
        }
      } catch (err: unknown) {
        if (isMounted) {
          setError(err instanceof Error ? err.message : 'Failed to render Mermaid diagram');
        }
      }
    }, 250);

    return () => {
      isMounted = false;
      clearTimeout(timer);
    };
  }, [chart, uniqueId]);

  const handleCopySource = () => {
    navigator.clipboard.writeText(chart.trim());
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <>
      {error ? (
        <div className="my-4 rounded-xl border border-amber-300/50 bg-amber-500/10 p-4 text-xs font-mono text-amber-800 dark:text-amber-200">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2 font-semibold">
              <AlertCircle className="w-4 h-4 text-amber-500" />
              <span>Mermaid Syntax Warning</span>
            </div>
            {!readOnly && (
              <button
                type="button"
                onClick={() => setIsEditorOpen(true)}
                className="flex items-center gap-1 px-2.5 py-1 rounded bg-amber-600 hover:bg-amber-700 text-white font-sans text-xs font-medium shadow-xs transition"
              >
                <Edit3 className="w-3.5 h-3.5" />
                <span>Open Studio & Fix</span>
              </button>
            )}
          </div>
          <pre className="overflow-x-auto text-[0.6875rem] p-2 rounded bg-black/5 dark:bg-black/30 whitespace-pre-wrap">
            {chart}
          </pre>
          <p className="mt-2 text-[0.625rem] text-amber-600 dark:text-amber-400">{error}</p>
        </div>
      ) : (
        <div
          className={`relative group my-2 ${
            borderless
              ? 'p-1 sm:p-2 bg-transparent'
              : 'rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-900/50 p-4 shadow-2xs hover:border-purple-300 dark:hover:border-purple-800/60'
          } transition-all`}
        >
          {!readOnly && (
            <div className="flex items-center justify-between pb-2 mb-2 border-b border-zinc-200/50 dark:border-zinc-800/50 text-xs text-zinc-500 opacity-70 group-hover:opacity-100 transition-opacity">
              <div className="flex items-center gap-2">
                <Layers className="w-3.5 h-3.5 text-purple-600 dark:text-purple-400" />
                <span className="font-mono text-[0.6875rem] uppercase tracking-wider font-semibold text-zinc-700 dark:text-zinc-300">
                  Diagram
                </span>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setIsEditorOpen(true)}
                  className="flex items-center gap-1 px-2 py-0.5 rounded bg-purple-50 dark:bg-purple-950/50 border border-purple-200 dark:border-purple-800 text-purple-700 dark:text-purple-300 hover:bg-purple-100 text-[0.6875rem] font-medium transition"
                  title="Open Interactive Mermaid Studio to edit this diagram"
                >
                  <Edit3 className="w-3 h-3 text-purple-600 dark:text-purple-400" />
                  <span>Edit</span>
                </button>

                <button
                  type="button"
                  onClick={() => setIsEditorOpen(true)}
                  className="p-1 rounded bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-700 text-zinc-600 dark:text-zinc-300 text-[0.6875rem] transition"
                  title="Fullscreen / Studio view"
                >
                  <Maximize2 className="w-3 h-3" />
                </button>

                <button
                  type="button"
                  onClick={handleCopySource}
                  className="flex items-center gap-1 px-2 py-0.5 rounded bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-700 text-[0.6875rem] text-zinc-600 dark:text-zinc-300 transition"
                  title="Copy Mermaid source code"
                >
                  {copied ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
                  <span>{copied ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
            </div>
          )}

          <div
            className="flex justify-center items-center overflow-x-auto py-2 [&>svg]:max-w-full [&>svg]:h-auto"
            dangerouslySetInnerHTML={{ __html: svg }}
          />
        </div>
      )}

      {/* Interactive Mermaid Studio Modal */}
      {isEditorOpen && (
        <MermaidModal
          isOpen={isEditorOpen}
          initialChart={chart}
          initialEditorMode={error ? 'code' : undefined}
          onClose={() => setIsEditorOpen(false)}
          onSave={onSaveChart}
        />
      )}
    </>
  );
};
