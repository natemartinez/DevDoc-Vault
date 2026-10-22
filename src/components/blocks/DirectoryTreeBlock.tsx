import React, { useState } from 'react';
import {
  Folder,
  FileCode,
  FileText,
  File,
  Code,
  Eye,
  Sparkles,
} from 'lucide-react';

interface DirectoryTreeBlockProps {
  content: string;
  isRenderMode?: boolean;
  onChange: (newContent: string) => void;
}

const PRESETS = [
  {
    id: 'fullstack',
    label: 'Full-Stack App',
    tree: `├── src/
│   ├── components/       # Visual UI blocks & layouts
│   ├── lib/              # Core DB & storage utilities
│   └── types/            # TypeScript schema contracts
├── tests/                # Automated regression test suites
└── package.json          # Dependencies & build scripts`,
  },
  {
    id: 'backend',
    label: 'Microservice',
    tree: `├── cmd/
│   └── server/           # Main application entrypoint
├── internal/
│   ├── api/              # HTTP router & handlers
│   ├── service/          # Core domain business logic
│   └── store/            # SQLite WAL persistence layer
├── migrations/           # Database schema migrations
└── Dockerfile            # Container definition`,
  },
  {
    id: 'docs-vault',
    label: 'Doc Vault',
    tree: `├── docs/
│   ├── architecture/     # System topologies & C4 models
│   ├── decisions/        # ADR architectural decision records
│   └── runbooks/         # Disaster recovery & deploy SOPs
└── README.md             # Project documentation index`,
  },
];

function getFileIcon(filename: string, isFolder: boolean) {
  if (isFolder) {
    return <Folder className="w-3.5 h-3.5 text-amber-500 fill-amber-500/20" />;
  }
  if (/\.(ts|tsx|js|jsx|json|go|py|rs|sql)$/i.test(filename)) {
    return <FileCode className="w-3.5 h-3.5 text-sky-500" />;
  }
  if (/\.(md|txt|doc|pdf)$/i.test(filename)) {
    return <FileText className="w-3.5 h-3.5 text-emerald-500" />;
  }
  return <File className="w-3.5 h-3.5 text-zinc-400" />;
}

export const DirectoryTreeBlock: React.FC<DirectoryTreeBlockProps> = ({
  content,
  isRenderMode = false,
  onChange,
}) => {
  const [mode, setMode] = useState<'visual' | 'code'>('visual');

  // Parse lines for visual display
  const parsedNodes = content
    .split('\n')
    .filter((l) => l.trim())
    .map((line, idx) => {
      let desc = '';
      let coreLine = line;
      const commentIdx = line.indexOf('#');
      if (commentIdx !== -1) {
        coreLine = line.slice(0, commentIdx).trimEnd();
        desc = line.slice(commentIdx + 1).trim();
      }

      const branchSymbolsMatch = coreLine.match(/^([\s│├──└───]+)(.*)$/);
      const prefix = branchSymbolsMatch ? branchSymbolsMatch[1] : '';
      const rawName = (branchSymbolsMatch ? branchSymbolsMatch[2] : coreLine).trim();
      const isFolder = rawName.endsWith('/') || rawName.includes('/');

      return {
        id: idx,
        raw: line,
        prefix,
        name: rawName,
        desc,
        isFolder,
      };
    });

  const renderVisualTree = () => (
    <div className="rounded-xl bg-zinc-900/90 text-zinc-200 p-3 sm:p-4 font-mono text-xs overflow-x-auto shadow-inner">
      <div className="space-y-1">
        {parsedNodes.map((node) => (
          <div
            key={node.id}
            className="flex items-center gap-2 py-0.5 hover:bg-zinc-800/40 px-1 rounded transition"
          >
            <span className="text-zinc-500 select-none">{node.prefix}</span>
            <span className="flex-shrink-0">{getFileIcon(node.name, node.isFolder)}</span>
            <span className={`font-semibold ${node.isFolder ? 'text-amber-200' : 'text-zinc-100'}`}>
              {node.name}
            </span>
            {node.desc && (
              <span className="text-[0.6875rem] text-zinc-400 font-sans italic ml-1">
                — {node.desc}
              </span>
            )}
          </div>
        ))}
      </div>
    </div>
  );

  // In publication rendering mode: pure visual tree
  if (isRenderMode) {
    return renderVisualTree();
  }

  return (
    <div className="space-y-2">
      {/* Presets and Controls */}
      <div className="flex flex-wrap items-center justify-between gap-1.5 pb-1 opacity-80 hover:opacity-100 transition-opacity">
        <div className="flex items-center gap-1 flex-wrap">
          <span className="text-[0.625rem] font-medium text-zinc-400 flex items-center gap-1">
            <Sparkles className="w-2.5 h-2.5 text-emerald-500" /> Presets:
          </span>
          {PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => onChange(p.tree)}
              className="text-[0.625rem] px-1.5 py-0.5 rounded border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 hover:text-emerald-600 font-medium transition"
            >
              {p.label}
            </button>
          ))}
        </div>

        <div className="flex items-center bg-zinc-100 dark:bg-zinc-800 p-0.5 rounded">
          <button
            type="button"
            onClick={() => setMode('visual')}
            className={`flex items-center gap-1 text-[0.625rem] px-1.5 py-0.5 rounded transition ${
              mode === 'visual'
                ? 'bg-white dark:bg-zinc-700 text-zinc-900 dark:text-zinc-100 font-medium shadow-2xs'
                : 'text-zinc-500 hover:text-zinc-800'
            }`}
            title="Visual Tree View"
          >
            <Eye className="w-2.5 h-2.5" />
            <span>Tree</span>
          </button>
          <button
            type="button"
            onClick={() => setMode('code')}
            className={`flex items-center gap-1 text-[0.625rem] px-1.5 py-0.5 rounded transition ${
              mode === 'code'
                ? 'bg-white dark:bg-zinc-700 text-zinc-900 dark:text-zinc-100 font-medium shadow-2xs'
                : 'text-zinc-500 hover:text-zinc-800'
            }`}
            title="Edit Tree Text"
          >
            <Code className="w-2.5 h-2.5" />
            <span>Edit</span>
          </button>
        </div>
      </div>

      {mode === 'visual' ? (
        renderVisualTree()
      ) : (
        <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-950 p-2">
          <textarea
            value={content}
            onChange={(e) => onChange(e.target.value)}
            rows={7}
            spellCheck={false}
            className="w-full bg-transparent font-mono text-xs text-zinc-100 focus:outline-none resize-y"
            placeholder="├── src/&#10;│   └── components/&#10;└── package.json"
          />
        </div>
      )}
    </div>
  );
};
