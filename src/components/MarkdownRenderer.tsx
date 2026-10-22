import React from 'react';
import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { MermaidBlock } from './MermaidBlock';
import { MaskedEnvBlock } from './MaskedEnvBlock';

interface MarkdownRendererProps {
  content: string;
  onContentChange?: (updatedContent: string) => void;
}

export const MarkdownRenderer: React.FC<MarkdownRendererProps> = ({
  content,
  onContentChange,
}) => {
  // Handler for interactive checklist checkboxes
  let checkboxCounter = 0;
  let mermaidCounter = 0;

  const handleMermaidBlockUpdate = (targetIndex: number, newChart: string) => {
    if (!onContentChange) return;
    let currentIndex = 0;
    const updated = content.replace(
      /(```mermaid[^\n]*\n)([\s\S]*?)(\n```)/g,
      (match, open, _body, close) => {
        const isTarget = currentIndex === targetIndex;
        currentIndex++;
        if (isTarget) {
          return `${open}${newChart.trim()}${close}`;
        }
        return match;
      }
    );
    onContentChange(updated);
  };

  const handleCheckboxToggle = (targetIndex: number) => {
    if (!onContentChange) return;

    let currentIndex = 0;
    // Regex matching markdown checklist items: - [ ] or - [x]
    const updated = content.replace(
      /^(\s*[-*+]\s+\[)( |x|X)(\]\s+)/gm,
      (match, prefix, state, suffix) => {
        const isTarget = currentIndex === targetIndex;
        currentIndex++;
        if (isTarget) {
          const newState = state.trim().toLowerCase() === 'x' ? ' ' : 'x';
          return `${prefix}${newState}${suffix}`;
        }
        return match;
      }
    );

    onContentChange(updated);
  };

  return (
    <div className="prose prose-zinc dark:prose-invert max-w-none text-zinc-800 dark:text-zinc-200">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          code({ inline, className, children, ...props }: any) {
            const match = /language-(\w+)/.exec(className || '');
            const lang = match ? match[1] : '';
            const codeString = String(children).replace(/\n$/, '');

            if (!inline && lang === 'mermaid') {
              const blockIdx = mermaidCounter++;
              return (
                <MermaidBlock
                  chart={codeString}
                  onSaveChart={(newChart) => handleMermaidBlockUpdate(blockIdx, newChart)}
                />
              );
            }

            if (!inline && (lang === 'env' || lang === 'dotenv')) {
              return <MaskedEnvBlock content={codeString} />;
            }

            if (!inline) {
              return (
                <div className="my-4 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-900 text-zinc-100 overflow-hidden font-mono text-xs">
                  {lang && (
                    <div className="px-4 py-1.5 bg-zinc-950/80 border-b border-zinc-800 text-[0.625rem] uppercase font-semibold text-zinc-400">
                      {lang}
                    </div>
                  )}
                  <pre className="p-4 overflow-x-auto">
                    <code>{codeString}</code>
                  </pre>
                </div>
              );
            }

            return (
              <code
                className="px-1.5 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800 text-zinc-800 dark:text-zinc-200 font-mono text-xs"
                {...props}
              >
                {children}
              </code>
            );
          },
          input({ type, checked, ...props }: any) {
            if (type === 'checkbox') {
              const itemIdx = checkboxCounter++;
              return (
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => handleCheckboxToggle(itemIdx)}
                  className="w-4 h-4 rounded border-zinc-300 dark:border-zinc-700 text-indigo-600 focus:ring-indigo-500 cursor-pointer align-middle mr-2 accent-indigo-600 transition"
                  {...props}
                />
              );
            }
            return <input type={type} checked={checked} {...props} />;
          },
          li({ children, className, ...props }: any) {
            return (
              <li
                className={`my-1 text-sm leading-relaxed ${
                  className?.includes('task-list-item') ? 'list-none flex items-start' : ''
                }`}
                {...props}
              >
                {children}
              </li>
            );
          },
          table({ children }: any) {
            return (
              <div className="my-4 overflow-x-auto rounded-lg border border-zinc-200 dark:border-zinc-800">
                <table className="w-full text-left text-xs divide-y divide-zinc-200 dark:divide-zinc-800">
                  {children}
                </table>
              </div>
            );
          },
          th({ children }: any) {
            return (
              <th className="px-4 py-2.5 bg-zinc-50 dark:bg-zinc-800/60 font-semibold text-zinc-700 dark:text-zinc-300">
                {children}
              </th>
            );
          },
          td({ children }: any) {
            return (
              <td className="px-4 py-2.5 border-t border-zinc-100 dark:border-zinc-800/40 text-zinc-600 dark:text-zinc-300">
                {children}
              </td>
            );
          },
          h1({ children }: any) {
            return (
              <h1 className="text-2xl font-bold tracking-tight text-zinc-900 dark:text-white mt-6 mb-3 pb-2 border-b border-zinc-200 dark:border-zinc-800">
                {children}
              </h1>
            );
          },
          h2({ children }: any) {
            return (
              <h2 className="text-xl font-semibold tracking-tight text-zinc-800 dark:text-zinc-100 mt-5 mb-2">
                {children}
              </h2>
            );
          },
          h3({ children }: any) {
            return (
              <h3 className="text-base font-semibold text-zinc-800 dark:text-zinc-100 mt-4 mb-1">
                {children}
              </h3>
            );
          },
          p({ children }: any) {
            return <p className="text-sm leading-relaxed mb-3 text-zinc-700 dark:text-zinc-300">{children}</p>;
          },
          blockquote({ children }: any) {
            return (
              <blockquote className="border-l-4 border-indigo-500 pl-4 my-3 text-zinc-600 dark:text-zinc-400 italic text-sm">
                {children}
              </blockquote>
            );
          },
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
};
