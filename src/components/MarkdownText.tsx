import React from 'react';
import ReactMarkdown, { type Components } from 'react-markdown';
import remarkGfm from 'remark-gfm';

interface MarkdownTextProps {
  content: string;
  inline?: boolean;
  className?: string;
}

const blockComponents: Components = {
  h1({ children }) {
    return (
      <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-zinc-900 dark:text-white mt-4 mb-2 pb-1 border-b border-zinc-200 dark:border-zinc-800">
        {children}
      </h1>
    );
  },
  h2({ children }) {
    return (
      <h2 className="text-lg sm:text-xl font-bold tracking-tight text-zinc-800 dark:text-zinc-100 mt-3 mb-1.5">
        {children}
      </h2>
    );
  },
  h3({ children }) {
    return (
      <h3 className="text-base sm:text-lg font-semibold text-zinc-800 dark:text-zinc-200 mt-3 mb-1">
        {children}
      </h3>
    );
  },
  h4({ children }) {
    return (
      <h4 className="text-sm font-semibold text-zinc-800 dark:text-zinc-200 mt-2.5 mb-1">
        {children}
      </h4>
    );
  },
  h5({ children }) {
    return (
      <h5 className="text-xs font-semibold uppercase tracking-wide text-zinc-600 dark:text-zinc-400 mt-2 mb-1">
        {children}
      </h5>
    );
  },
  h6({ children }) {
    return (
      <h6 className="text-xs font-semibold text-zinc-500 dark:text-zinc-400 mt-2 mb-1">
        {children}
      </h6>
    );
  },
  p({ children }) {
    return (
      <p className="text-xs sm:text-sm text-zinc-700 dark:text-zinc-300 leading-relaxed mb-2 last:mb-0">
        {children}
      </p>
    );
  },
  ul({ children }) {
    return (
      <ul className="my-1.5 ml-4 list-disc space-y-1 text-xs sm:text-sm text-zinc-700 dark:text-zinc-300">
        {children}
      </ul>
    );
  },
  ol({ children }) {
    return (
      <ol className="my-1.5 ml-4 list-decimal space-y-1 text-xs sm:text-sm text-zinc-700 dark:text-zinc-300">
        {children}
      </ol>
    );
  },
  li({ children }) {
    return <li className="leading-relaxed pl-1">{children}</li>;
  },
  blockquote({ children }) {
    return (
      <blockquote className="my-2 border-l-4 border-indigo-500 pl-3 text-xs sm:text-sm italic text-zinc-600 dark:text-zinc-400">
        {children}
      </blockquote>
    );
  },
  hr() {
    return <hr className="my-4 border-zinc-200 dark:border-zinc-800" />;
  },
  a({ children, href }) {
    return (
      <a
        href={href}
        target="_blank"
        rel="noreferrer"
        onClick={(event) => event.stopPropagation()}
        className="text-indigo-600 dark:text-indigo-400 underline underline-offset-2 hover:text-indigo-700 dark:hover:text-indigo-300"
      >
        {children}
      </a>
    );
  },
  strong({ children }) {
    return <strong className="font-semibold text-zinc-900 dark:text-zinc-100">{children}</strong>;
  },
  code({ className, children, node: _node, ...props }) {
    const isBlock = Boolean(className?.startsWith('language-'));
    if (isBlock) {
      return (
        <code className={`font-mono ${className || ''}`} {...props}>
          {children}
        </code>
      );
    }
    return (
      <code className="rounded bg-zinc-100 px-1.5 py-0.5 font-mono text-[0.9em] text-zinc-800 dark:bg-zinc-800 dark:text-zinc-200">
        {children}
      </code>
    );
  },
  pre({ children }) {
    return (
      <pre className="my-2 overflow-x-auto rounded-lg border border-zinc-200 bg-zinc-900 p-3 text-[0.6875rem] leading-relaxed text-zinc-100 dark:border-zinc-800 [&>code]:bg-transparent [&>code]:p-0 [&>code]:text-inherit">
        {children}
      </pre>
    );
  },
  table({ children }) {
    return (
      <div className="my-2 overflow-x-auto rounded-lg border border-zinc-200 dark:border-zinc-800">
        <table className="w-full border-collapse text-left text-xs">{children}</table>
      </div>
    );
  },
  thead({ children }) {
    return (
      <thead className="bg-zinc-50 dark:bg-zinc-900 border-b border-zinc-200 dark:border-zinc-800">
        {children}
      </thead>
    );
  },
  tbody({ children }) {
    return <tbody>{children}</tbody>;
  },
  tr({ children }) {
    return (
      <tr className="border-b border-zinc-100 last:border-b-0 dark:border-zinc-800/80">
        {children}
      </tr>
    );
  },
  th({ children }) {
    return (
      <th className="border-r border-zinc-200 px-3 py-2 font-bold text-zinc-900 last:border-r-0 dark:border-zinc-800 dark:text-zinc-100">
        {children}
      </th>
    );
  },
  td({ children }) {
    return (
      <td className="border-r border-zinc-200 px-3 py-2 text-zinc-700 last:border-r-0 dark:border-zinc-800 dark:text-zinc-300">
        {children}
      </td>
    );
  },
  input({ type, checked, node: _node, ...props }) {
    if (type === 'checkbox') {
      return (
        <input
          type="checkbox"
          checked={checked}
          readOnly
          className="mr-1.5 inline-block h-3.5 w-3.5 rounded border-zinc-300 align-middle accent-indigo-600 dark:border-zinc-700"
          {...props}
        />
      );
    }
    return <input type={type} checked={checked} readOnly {...props} />;
  },
};

const inlineComponents: Components = {
  ...blockComponents,
  p({ children }) {
    return <>{children}</>;
  },
  ul({ children }) {
    return <span className="inline-flex flex-wrap gap-x-2">{children}</span>;
  },
  ol({ children }) {
    return <span className="inline-flex flex-wrap gap-x-2">{children}</span>;
  },
  li({ children }) {
    return <span>{children}</span>;
  },
  h1({ children }) {
    return <strong className="font-semibold">{children}</strong>;
  },
  h2({ children }) {
    return <strong className="font-semibold">{children}</strong>;
  },
  h3({ children }) {
    return <strong className="font-semibold">{children}</strong>;
  },
  h4({ children }) {
    return <strong className="font-semibold">{children}</strong>;
  },
  h5({ children }) {
    return <strong className="font-semibold">{children}</strong>;
  },
  h6({ children }) {
    return <strong className="font-semibold">{children}</strong>;
  },
  blockquote({ children }) {
    return <>{children}</>;
  },
  pre({ children }) {
    return <code className="font-mono">{children}</code>;
  },
};

export const MarkdownText: React.FC<MarkdownTextProps> = ({
  content,
  inline = false,
  className = '',
}) => {
  if (!content || !content.trim()) return null;

  const Wrapper = inline ? 'span' : 'div';

  return (
    <Wrapper className={className}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={inline ? inlineComponents : blockComponents}
      >
        {content}
      </ReactMarkdown>
    </Wrapper>
  );
};
