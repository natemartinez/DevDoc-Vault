import React, { useState } from 'react';
import { MaskedEnvBlock } from '../MaskedEnvBlock';
import { Code, Eye } from 'lucide-react';

interface MaskedEnvBlockCardProps {
  content: string;
  isRenderMode?: boolean;
  onChange: (newContent: string) => void;
}

export const MaskedEnvBlockCard: React.FC<MaskedEnvBlockCardProps> = ({
  content,
  isRenderMode = false,
  onChange,
}) => {
  const [mode, setMode] = useState<'masked' | 'edit'>('masked');

  if (isRenderMode) {
    return <MaskedEnvBlock content={content} />;
  }

  return (
    <div className="space-y-1.5 my-1">
      <div className="flex items-center justify-end pb-1 opacity-80 hover:opacity-100 transition-opacity">
        <div className="flex items-center bg-zinc-100 dark:bg-zinc-800 p-0.5 rounded">
          <button
            type="button"
            onClick={() => setMode('masked')}
            className={`flex items-center gap-1 text-[0.625rem] px-1.5 py-0.5 rounded transition ${
              mode === 'masked'
                ? 'bg-white dark:bg-zinc-700 text-zinc-900 dark:text-zinc-100 font-medium shadow-2xs'
                : 'text-zinc-500 hover:text-zinc-800'
            }`}
          >
            <Eye className="w-2.5 h-2.5" />
            <span>Masked</span>
          </button>
          <button
            type="button"
            onClick={() => setMode('edit')}
            className={`flex items-center gap-1 text-[0.625rem] px-1.5 py-0.5 rounded transition ${
              mode === 'edit'
                ? 'bg-white dark:bg-zinc-700 text-zinc-900 dark:text-zinc-100 font-medium shadow-2xs'
                : 'text-zinc-500 hover:text-zinc-800'
            }`}
          >
            <Code className="w-2.5 h-2.5" />
            <span>Edit</span>
          </button>
        </div>
      </div>

      {mode === 'masked' ? (
        <MaskedEnvBlock content={content} />
      ) : (
        <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-950 p-2">
          <textarea
            value={content}
            onChange={(e) => onChange(e.target.value)}
            rows={5}
            spellCheck={false}
            className="w-full bg-transparent font-mono text-xs text-zinc-100 focus:outline-none resize-y"
            placeholder="PORT=3000&#10;DATABASE_URL=data/vault.db"
          />
        </div>
      )}
    </div>
  );
};
