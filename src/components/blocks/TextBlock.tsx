import React from 'react';
import { MarkdownText } from '../MarkdownText';

interface TextBlockProps {
  content: string;
  isRenderMode?: boolean;
  onChange: (newContent: string) => void;
}

export const TextBlock: React.FC<TextBlockProps> = ({
  content,
  isRenderMode = false,
  onChange,
}) => {
  if (isRenderMode) {
    if (!content.trim()) return null;
    return (
      <div className="my-1.5 font-sans">
        <MarkdownText content={content} />
      </div>
    );
  }

  return (
    <div className="my-0.5">
      <textarea
        value={content}
        onChange={(e) => onChange(e.target.value)}
        rows={Math.max(2, content.split('\n').length)}
        className="w-full text-xs sm:text-sm text-zinc-800 dark:text-zinc-200 bg-transparent border-0 focus:ring-0 focus:outline-none resize-y placeholder:text-zinc-400 leading-relaxed font-sans p-1 rounded hover:bg-zinc-50/50 dark:hover:bg-zinc-900/30"
        placeholder="Write technical context, rationale, and specifications..."
      />
    </div>
  );
};
