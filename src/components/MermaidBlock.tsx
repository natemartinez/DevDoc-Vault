import React, { useEffect, useId, useState } from 'react';
import mermaid from 'mermaid';
import { AlertCircle, Copy, Check } from 'lucide-react';

interface MermaidBlockProps {
  chart: string;
}

mermaid.initialize({
  startOnLoad: false,
  theme: 'neutral',
  securityLevel: 'loose',
  fontFamily: 'inherit',
});

export const MermaidBlock: React.FC<MermaidBlockProps> = ({ chart }) => {
  const uniqueId = useId().replace(/[^a-zA-Z0-9]/g, '_');
  const [svg, setSvg] = useState<string>('');
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let isMounted = true;
    setError(null);

    const renderChart = async () => {
      try {
        const id = `mermaid_${uniqueId}_${Math.floor(Math.random() * 10000)}`;
        const { svg: renderedSvg } = await mermaid.render(id, chart.trim());
        if (isMounted) {
          setSvg(renderedSvg);
        }
      } catch (err: unknown) {
        if (isMounted) {
          setError(err instanceof Error ? err.message : 'Failed to render Mermaid diagram');
        }
      }
    };

    if (chart.trim()) {
      renderChart();
    }

    return () => {
      isMounted = false;
    };
  }, [chart, uniqueId]);

  const handleCopySource = () => {
    navigator.clipboard.writeText(chart.trim());
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  if (error) {
    return (
      <div className="my-4 rounded-lg border border-amber-300/40 bg-amber-500/10 p-4 text-xs font-mono text-amber-800 dark:text-amber-200">
        <div className="flex items-center gap-2 mb-2 font-semibold">
          <AlertCircle className="w-4 h-4 text-amber-500" />
          <span>Mermaid Syntax Warning</span>
        </div>
        <pre className="overflow-x-auto text-[11px] whitespace-pre-wrap">{chart}</pre>
        <p className="mt-2 text-[10px] text-amber-600 dark:text-amber-400">{error}</p>
      </div>
    );
  }

  return (
    <div className="relative group my-4 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-900/50 p-4 transition-all">
      <div className="flex items-center justify-between pb-2 mb-3 border-b border-zinc-200/60 dark:border-zinc-800/60 text-xs text-zinc-500">
        <span className="font-mono text-[11px] uppercase tracking-wider font-semibold text-zinc-600 dark:text-zinc-400">
          Architecture Diagram (Mermaid)
        </span>
        <button
          type="button"
          onClick={handleCopySource}
          className="flex items-center gap-1 px-2 py-1 rounded bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-700 text-[11px] text-zinc-600 dark:text-zinc-300 transition-colors"
          title="Copy Mermaid source code"
        >
          {copied ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
          <span>{copied ? 'Copied' : 'Copy Code'}</span>
        </button>
      </div>
      <div
        className="flex justify-center items-center overflow-x-auto py-2 [&>svg]:max-w-full [&>svg]:h-auto"
        dangerouslySetInnerHTML={{ __html: svg }}
      />
    </div>
  );
};
