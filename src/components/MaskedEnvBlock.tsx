import React, { useState } from 'react';
import { Eye, EyeOff, Copy, Check, Lock } from 'lucide-react';

interface MaskedEnvBlockProps {
  content: string;
}

export const MaskedEnvBlock: React.FC<MaskedEnvBlockProps> = ({ content }) => {
  const [revealed, setRevealed] = useState(false);
  const [copied, setCopied] = useState(false);

  // Parse lines into key-value pairs or comment lines
  const parsedLines = content.split('\n').map((line, idx) => {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) {
      return { type: 'comment' as const, raw: line, id: idx };
    }

    const equalIndex = line.indexOf('=');
    if (equalIndex === -1) {
      return { type: 'comment' as const, raw: line, id: idx };
    }

    const key = line.slice(0, equalIndex);
    const value = line.slice(equalIndex + 1);
    return {
      type: 'entry' as const,
      key,
      value,
      id: idx,
    };
  });

  const handleCopyRaw = async () => {
    await navigator.clipboard.writeText(content);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="my-4 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-950 text-zinc-100 font-mono text-xs overflow-hidden shadow-sm">
      {/* Header bar */}
      <div className="flex items-center justify-between px-4 py-2.5 bg-zinc-900 border-b border-zinc-800/80">
        <div className="flex items-center gap-2">
          <Lock className="w-3.5 h-3.5 text-amber-400" />
          <span className="text-[0.6875rem] font-medium tracking-wide uppercase text-zinc-400">
            Masked Environment Variables (.env)
          </span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setRevealed(!revealed)}
            className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-[0.6875rem] font-sans transition-colors"
            title={revealed ? 'Hide values' : 'Reveal secrets'}
          >
            {revealed ? (
              <>
                <EyeOff className="w-3.5 h-3.5 text-zinc-400" />
                <span>Mask Secrets</span>
              </>
            ) : (
              <>
                <Eye className="w-3.5 h-3.5 text-emerald-400" />
                <span>Reveal Secrets</span>
              </>
            )}
          </button>
          <button
            type="button"
            onClick={handleCopyRaw}
            className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-[0.6875rem] font-sans transition-colors"
            title="Copy as raw .env string"
          >
            {copied ? (
              <>
                <Check className="w-3.5 h-3.5 text-emerald-400" />
                <span className="text-emerald-400">Copied</span>
              </>
            ) : (
              <>
                <Copy className="w-3.5 h-3.5 text-zinc-400" />
                <span>Copy Raw</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Code body */}
      <div className="p-4 overflow-x-auto space-y-1">
        {parsedLines.map((line) => {
          if (line.type === 'comment') {
            return (
              <div key={line.id} className="text-zinc-500 italic select-none">
                {line.raw}
              </div>
            );
          }

          return (
            <div key={line.id} className="flex items-baseline leading-relaxed">
              <span className="text-sky-300 font-semibold">{line.key}</span>
              <span className="text-zinc-500 mx-0.5">=</span>
              {revealed ? (
                <span className="text-emerald-400 break-all select-all font-mono">
                  {line.value}
                </span>
              ) : (
                <span className="text-zinc-500 tracking-widest select-none cursor-pointer" onClick={() => setRevealed(true)}>
                  ••••••••••••••••
                </span>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};
