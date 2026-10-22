import React from 'react';
import { MarkdownText } from '../MarkdownText';

interface HeadingBlockProps {
  content: string;
  level?: number;
  isRenderMode?: boolean;
  onChange: (newContent: string, newMeta?: Record<string, any>) => void;
}

export const HeadingBlock: React.FC<HeadingBlockProps> = ({
  content,
  level = 2,
  isRenderMode = false,
  onChange,
}) => {
  const handleLevelChange = (newLevel: number) => {
    onChange(content, { level: newLevel });
  };

  if (isRenderMode) {
    if (level === 1) {
      return (
        <h1 className="text-xl sm:text-2xl font-bold text-zinc-950 dark:text-white mt-4 mb-2 pb-1 border-b border-zinc-200/60 dark:border-zinc-800/60">
          <MarkdownText content={content} inline />
        </h1>
      );
    }
    if (level === 2) {
      return (
        <h2 className="text-lg sm:text-xl font-bold text-zinc-900 dark:text-zinc-100 mt-3 mb-1.5">
          <MarkdownText content={content} inline />
        </h2>
      );
    }
    return (
      <h3 className="text-base sm:text-lg font-semibold text-zinc-800 dark:text-zinc-200 mt-2 mb-1">
        <MarkdownText content={content} inline />
      </h3>
    );
  }

  const getStyle = () => {
    if (level === 1) return 'text-xl font-bold text-zinc-950 dark:text-white';
    if (level === 2) return 'text-lg font-bold text-zinc-900 dark:text-zinc-100';
    return 'text-base font-semibold text-zinc-800 dark:text-zinc-200';
  };

  return (
    <div className="flex items-center gap-2 my-1">
      {/* Level Switcher */}
      <div className="flex items-center bg-zinc-100 dark:bg-zinc-800 p-0.5 rounded flex-shrink-0 opacity-70 hover:opacity-100 transition-opacity">
        {[1, 2, 3].map((lvl) => (
          <button
            key={lvl}
            type="button"
            onClick={() => handleLevelChange(lvl)}
            className={`text-[0.625rem] font-mono font-bold px-1.5 py-0.5 rounded transition ${
              level === lvl
                ? 'bg-white dark:bg-zinc-700 text-indigo-600 dark:text-indigo-400 shadow-2xs'
                : 'text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200'
            }`}
          >
            H{lvl}
          </button>
        ))}
      </div>

      {/* Heading Text Input */}
      <input
        type="text"
        value={content}
        onChange={(e) => onChange(e.target.value, { level })}
        placeholder={`Heading ${level}...`}
        className={`flex-1 bg-transparent border-0 focus:ring-0 focus:outline-none placeholder:text-zinc-400 ${getStyle()}`}
      />
    </div>
  );
};
