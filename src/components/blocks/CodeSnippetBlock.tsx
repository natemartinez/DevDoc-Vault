import React, { useState } from 'react';
import {
  Copy,
  Check,
  ExternalLink,
  Code2,
  FileCode,
  Eye,
  Edit3,
} from 'lucide-react';
import { PrismLight as SyntaxHighlighter } from 'react-syntax-highlighter';
import python from 'react-syntax-highlighter/dist/esm/languages/prism/python';
import typescript from 'react-syntax-highlighter/dist/esm/languages/prism/typescript';
import javascript from 'react-syntax-highlighter/dist/esm/languages/prism/javascript';
import rust from 'react-syntax-highlighter/dist/esm/languages/prism/rust';
import go from 'react-syntax-highlighter/dist/esm/languages/prism/go';
import sql from 'react-syntax-highlighter/dist/esm/languages/prism/sql';
import bash from 'react-syntax-highlighter/dist/esm/languages/prism/bash';
import c from 'react-syntax-highlighter/dist/esm/languages/prism/c';
import cpp from 'react-syntax-highlighter/dist/esm/languages/prism/cpp';
import json from 'react-syntax-highlighter/dist/esm/languages/prism/json';
import yaml from 'react-syntax-highlighter/dist/esm/languages/prism/yaml';
import markup from 'react-syntax-highlighter/dist/esm/languages/prism/markup';
import css from 'react-syntax-highlighter/dist/esm/languages/prism/css';
import { CODE_THEMES, getCodeTheme } from '../../lib/codeThemes';

interface CodeSnippetBlockProps {
  content: string;
  title?: string;
  language?: string;
  filePath?: string;
  lineNumber?: string | number;
  description?: string;
  theme?: string;
  isRenderMode?: boolean;
  onChange: (
    newContent: string,
    newMeta?: Record<string, any>,
    newTitle?: string
  ) => void;
}

const COMMON_LANGUAGES = [
  'python',
  'typescript',
  'javascript',
  'rust',
  'go',
  'sql',
  'bash',
  'c',
  'cpp',
  'json',
  'yaml',
  'html',
  'css',
];

const LANGUAGE_REGISTRY: Record<string, any> = {
  python,
  typescript,
  javascript,
  rust,
  go,
  sql,
  bash,
  c,
  cpp,
  json,
  yaml,
  markup,
  css,
};

Object.entries(LANGUAGE_REGISTRY).forEach(([name, definition]) => {
  SyntaxHighlighter.registerLanguage(name, definition);
});

const LANGUAGE_ALIASES: Record<string, string> = {
  html: 'markup',
  htm: 'markup',
  ts: 'typescript',
  js: 'javascript',
  sh: 'bash',
  shell: 'bash',
  yml: 'yaml',
  cxx: 'cpp',
};

function normalizeLanguage(language?: string): string {
  const key = (language || 'text').toLowerCase();
  return LANGUAGE_ALIASES[key] || key;
}

function isSupportedLanguage(language: string): boolean {
  return Object.prototype.hasOwnProperty.call(LANGUAGE_REGISTRY, language);
}

export const CodeSnippetBlock: React.FC<CodeSnippetBlockProps> = ({
  content,
  title = '',
  language = 'python',
  filePath = '',
  lineNumber = '',
  description = '',
  theme = '',
  isRenderMode = false,
  onChange,
}) => {
  const [copied, setCopied] = useState(false);
  const [activeTab, setActiveTab] = useState<'edit' | 'preview'>('edit');

  const selectedTheme = getCodeTheme(theme);
  const normalizedLanguage = normalizeLanguage(language);
  const canHighlight = isSupportedLanguage(normalizedLanguage);
  const isDark = selectedTheme.isDark;
  const chrome = isDark
    ? {
        card: 'border-zinc-800 bg-zinc-950 text-zinc-100',
        header: 'bg-zinc-900/90 border-zinc-800/80',
        subheader: 'bg-zinc-900/40 border-zinc-800/60',
        languageBadge:
          'bg-violet-950/60 text-violet-300 border-violet-700/60',
        title: 'text-zinc-100',
        path: 'text-zinc-300',
        description: 'text-zinc-400',
        lineBadge: 'bg-zinc-800 text-zinc-400 border-zinc-700/80',
        copy: 'bg-zinc-800 hover:bg-zinc-700 text-zinc-200 border-zinc-700/80',
        copyDone:
          'bg-emerald-950/80 text-emerald-300 border-emerald-600/70',
        ide: 'bg-indigo-950/70 hover:bg-indigo-900/90 text-indigo-200 border-indigo-700/70',
        ideDisabled: 'bg-zinc-900 text-zinc-500 border-zinc-800',
        fallbackBorder: '#3f3f46',
      }
    : {
        card: 'border-zinc-200 bg-white text-zinc-900',
        header: 'bg-zinc-100 border-zinc-200',
        subheader: 'bg-zinc-50 border-zinc-200',
        languageBadge:
          'bg-violet-100 text-violet-700 border-violet-200',
        title: 'text-zinc-900',
        path: 'text-zinc-700',
        description: 'text-zinc-500',
        lineBadge: 'bg-zinc-200 text-zinc-600 border-zinc-300',
        copy: 'bg-white hover:bg-zinc-100 text-zinc-700 border-zinc-300',
        copyDone: 'bg-emerald-50 text-emerald-700 border-emerald-300',
        ide: 'bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border-indigo-200',
        ideDisabled: 'bg-zinc-100 text-zinc-400 border-zinc-200',
        fallbackBorder: '#d4d4d8',
      };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(content);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback if clipboard API is restricted
      setCopied(false);
    }
  };

  const cleanFilePath = filePath.trim();
  const lineSuffix = lineNumber ? `:${String(lineNumber).replace(/[^0-9]/g, '')}` : '';
  const vscodeUrl = cleanFilePath
    ? `vscode://file/${cleanFilePath.startsWith('/') ? cleanFilePath.slice(1) : cleanFilePath}${lineSuffix}`
    : '';

  const lines = content.split('\n');

  // Render Card Component (used in Document View and Preview mode)
  const renderCard = () => (
    <div className={`rounded-xl border ${chrome.card} shadow-sm overflow-hidden my-3`}>
      {/* Top Header: Language Badge + Function Title + Action Controls */}
      <div className={`${chrome.header} border-b px-4 py-3 sm:px-5 sm:py-3.5 flex flex-wrap items-center justify-between gap-3`}>
        {/* Left: Language Pill & Symbol Title */}
        <div className="flex items-center gap-2.5 min-w-0">
          <span className={`inline-flex items-center px-2.5 py-0.5 rounded text-[0.625rem] font-bold uppercase tracking-wider border ${chrome.languageBadge}`}>
            {(language || 'CODE').toUpperCase()}
          </span>
          <span className={`font-mono text-sm sm:text-base font-bold ${chrome.title} truncate tracking-tight`}>
            {title || 'Anonymous Snippet'}
          </span>
        </div>

        {/* Right: Distinct Action Controls */}
        <div className="flex items-center gap-2 sm:gap-2.5 shrink-0">
          {/* Copy Button */}
          <button
            type="button"
            onClick={handleCopy}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition shadow-2xs ${
              copied ? chrome.copyDone : chrome.copy
            }`}
            title="Copy code to clipboard"
          >
            {copied ? (
              <Check className="w-3.5 h-3.5 text-emerald-400" />
            ) : (
              <Copy className="w-3.5 h-3.5 text-zinc-400" />
            )}
            <span>{copied ? 'Copied' : 'Copy'}</span>
          </button>

          {/* Open in IDE Deep Link */}
          {cleanFilePath ? (
            <a
              href={vscodeUrl}
              title={`Open ${cleanFilePath}${lineNumber ? ` at line ${lineNumber}` : ''} in VS Code`}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold border transition shadow-2xs ${chrome.ide}`}
            >
              <ExternalLink className="w-3.5 h-3.5 text-indigo-400" />
              <span>Open in IDE</span>
            </a>
          ) : (
            <span
              title="Add a source file path in edit mode to enable IDE opening"
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border cursor-not-allowed opacity-60 ${chrome.ideDisabled}`}
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Open in IDE</span>
            </span>
          )}
        </div>
      </div>

      {/* Subheader: File Path Attribution & Purpose Description */}
      {(cleanFilePath || description) && (
        <div className={`${chrome.subheader} border-b px-4 py-2 sm:px-5 sm:py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs`}>
          {cleanFilePath ? (
            <div className={`flex items-center gap-2 font-mono ${chrome.path} min-w-0`}>
              <FileCode className="w-3.5 h-3.5 text-violet-500 shrink-0" />
              <span className="truncate">{cleanFilePath}</span>
              {lineNumber && (
                <span className={`px-1.5 py-0.5 rounded text-[0.625rem] font-mono border shrink-0 ${chrome.lineBadge}`}>
                  L{lineNumber}
                </span>
              )}
            </div>
          ) : (
            <div />
          )}

          {description && (
            <div className={`italic text-xs max-w-xl truncate ${chrome.description}`}>
              {description}
            </div>
          )}
        </div>
      )}

      {/* Themed Code Body with Syntax Highlighting */}
      <div className="overflow-x-auto" style={{ backgroundColor: selectedTheme.surface }}>
        {canHighlight ? (
          <SyntaxHighlighter
            language={normalizedLanguage}
            style={selectedTheme.style}
            showLineNumbers
            customStyle={{
              margin: 0,
              padding: '1rem 1.25rem',
              background: selectedTheme.surface,
              fontSize: '0.8125rem',
              lineHeight: 1.65,
              overflowX: 'auto',
            }}
            lineNumberStyle={{
              color: selectedTheme.lineNumberColor,
              minWidth: '2.75em',
              paddingRight: '1em',
              userSelect: 'none',
            }}
            codeTagProps={{ style: { fontFamily: 'inherit' } }}
          >
            {content}
          </SyntaxHighlighter>
        ) : (
          <div className="flex p-4 font-mono text-xs sm:text-[0.8125rem] leading-relaxed">
            <div
              className="select-none text-right pr-4 border-r mr-4"
              style={{
                color: selectedTheme.lineNumberColor,
                borderColor: chrome.fallbackBorder,
              }}
            >
              {lines.map((_, i) => (
                <div key={i}>{i + 1}</div>
              ))}
            </div>
            <pre
              className="whitespace-pre flex-1 focus:outline-none"
              style={{ color: isDark ? '#e5e7eb' : '#1f2937' }}
            >
              {content}
            </pre>
          </div>
        )}
      </div>
    </div>
  );

  // In publication / Document View mode
  if (isRenderMode) {
    return renderCard();
  }

  // In Edit Mode
  return (
    <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/60 p-4 sm:p-5 space-y-4 my-2 shadow-xs">
      {/* Edit Mode Micro-Header */}
      <div className="flex items-center justify-between pb-2 border-b border-zinc-200/80 dark:border-zinc-800">
        <div className="flex items-center gap-2">
          <Code2 className="w-4 h-4 text-violet-600 dark:text-violet-400" />
          <span className="text-xs font-bold uppercase tracking-wider text-zinc-700 dark:text-zinc-300">
            Code Snippet & Function Card
          </span>
        </div>

        {/* Tab switch between Editor and Preview */}
        <div className="flex items-center bg-zinc-100 dark:bg-zinc-800 p-0.5 rounded-lg text-xs">
          <button
            type="button"
            onClick={() => setActiveTab('edit')}
            className={`flex items-center gap-1 px-2.5 py-1 rounded-md transition font-medium ${
              activeTab === 'edit'
                ? 'bg-white dark:bg-zinc-700 text-zinc-900 dark:text-zinc-100 shadow-2xs'
                : 'text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200'
            }`}
          >
            <Edit3 className="w-3 h-3" />
            <span>Edit</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('preview')}
            className={`flex items-center gap-1 px-2.5 py-1 rounded-md transition font-medium ${
              activeTab === 'preview'
                ? 'bg-white dark:bg-zinc-700 text-zinc-900 dark:text-zinc-100 shadow-2xs'
                : 'text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200'
            }`}
          >
            <Eye className="w-3 h-3" />
            <span>Preview</span>
          </button>
        </div>
      </div>

      {activeTab === 'preview' ? (
        renderCard()
      ) : (
        <div className="space-y-3.5">
          {/* Row 1: Function / Symbol Name, Language & Theme */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
            <div className="sm:col-span-6 space-y-1">
              <label className="text-[0.625rem] font-bold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider block">
                Function / Symbol Name
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) =>
                  onChange(
                    content,
                    { language, filePath, lineNumber, description, codeTheme: theme },
                    e.target.value
                  )
                }
                placeholder="e.g. calculate_pitch_trajectory"
                className="w-full text-xs font-mono font-semibold px-3 py-2 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50/50 dark:bg-zinc-800/80 text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none focus:ring-1 focus:ring-violet-500"
              />
            </div>

            <div className="sm:col-span-3 space-y-1">
              <label className="text-[0.625rem] font-bold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider block">
                Language
              </label>
              <select
                value={language.toLowerCase()}
                onChange={(e) =>
                  onChange(
                    content,
                    {
                      language: e.target.value,
                      filePath,
                      lineNumber,
                      description,
                      codeTheme: theme,
                    },
                    title
                  )
                }
                className="w-full text-xs font-medium px-3 py-2 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50/50 dark:bg-zinc-800/80 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-1 focus:ring-violet-500"
              >
                {COMMON_LANGUAGES.map((lang) => (
                  <option key={lang} value={lang}>
                    {lang.toUpperCase()}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-3 space-y-1">
              <label className="text-[0.625rem] font-bold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider block">
                Code Theme
              </label>
              <select
                value={selectedTheme.id}
                onChange={(e) =>
                  onChange(
                    content,
                    {
                      language,
                      filePath,
                      lineNumber,
                      description,
                      codeTheme: e.target.value,
                    },
                    title
                  )
                }
                className="w-full text-xs font-medium px-3 py-2 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50/50 dark:bg-zinc-800/80 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-1 focus:ring-violet-500"
              >
                {CODE_THEMES.map((themeOption) => (
                  <option key={themeOption.id} value={themeOption.id}>
                    {themeOption.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Row 2: Source File Path & Line # */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
            <div className="sm:col-span-9 space-y-1">
              <label className="text-[0.625rem] font-bold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider block">
                Source File Path
              </label>
              <input
                type="text"
                value={filePath}
                onChange={(e) =>
                  onChange(
                    content,
                    {
                      language,
                      filePath: e.target.value,
                      lineNumber,
                      description,
                      codeTheme: theme,
                    },
                    title
                  )
                }
                placeholder="e.g. backend/engine/pitching_engine/calculations.py"
                className="w-full text-xs font-mono px-3 py-2 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50/50 dark:bg-zinc-800/80 text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none focus:ring-1 focus:ring-violet-500"
              />
            </div>

            <div className="sm:col-span-3 space-y-1">
              <label className="text-[0.625rem] font-bold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider block">
                Line # or Range
              </label>
              <input
                type="text"
                value={lineNumber}
                onChange={(e) =>
                  onChange(
                    content,
                    {
                      language,
                      filePath,
                      lineNumber: e.target.value,
                      description,
                      codeTheme: theme,
                    },
                    title
                  )
                }
                placeholder="e.g. 35 or 35-58"
                className="w-full text-xs font-mono px-3 py-2 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50/50 dark:bg-zinc-800/80 text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none focus:ring-1 focus:ring-violet-500"
              />
            </div>
          </div>

          {/* Row 3: Purpose / Capability Summary */}
          <div className="space-y-1">
            <label className="text-[0.625rem] font-bold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider block">
              Purpose / Capability Summary (Optional)
            </label>
            <input
              type="text"
              value={description}
              onChange={(e) =>
                onChange(
                  content,
                  {
                    language,
                    filePath,
                    lineNumber,
                    description: e.target.value,
                    codeTheme: theme,
                  },
                  title
                )
              }
              placeholder="e.g. Calculates aerodynamic Magnus drag and plate crossing coordinates."
              className="w-full text-xs px-3 py-2 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50/50 dark:bg-zinc-800/80 text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none focus:ring-1 focus:ring-violet-500"
            />
          </div>

          {/* Row 4: Code Implementation */}
          <div className="space-y-1">
            <label className="text-[0.625rem] font-bold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider block">
              Code Implementation
            </label>
            <textarea
              value={content}
              onChange={(e) =>
                onChange(
                  e.target.value,
                  { language, filePath, lineNumber, description, codeTheme: theme },
                  title
                )
              }
              rows={8}
              spellCheck={false}
              className="w-full bg-zinc-950 text-zinc-100 font-mono text-xs p-3.5 rounded-lg border border-zinc-800 focus:outline-none focus:ring-1 focus:ring-violet-500 resize-y leading-relaxed"
              placeholder="def calculate_pitch_trajectory(...):"
            />
          </div>
        </div>
      )}
    </div>
  );
};

