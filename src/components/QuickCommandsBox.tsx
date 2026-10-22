import React, { useState, useMemo } from 'react';
import {
  Bold,
  Italic,
  Strikethrough,
  Code,
  Heading1,
  Heading2,
  Heading3,
  Heading4,
  List,
  ListOrdered,
  CheckSquare,
  Quote,
  Table as TableIcon,
  FolderTree,
  FileCode,
  Link,
  Minus,
  AlertCircle,
  Sparkles,
  Search,
  ChevronUp,
  ChevronDown,
  Layers,
  GitCommit,
  Shield,
  HelpCircle,
  Maximize2,
  Minimize2,
  Lightbulb,
  AlertTriangle,
  Flame,
  FileText,
} from 'lucide-react';

export interface QuickCommand {
  id: string;
  label: string;
  category: 'Formatting' | 'Headings' | 'Lists' | 'Tables' | 'Diagrams' | 'Callouts' | 'Code';
  icon: React.ComponentType<{ className?: string }>;
  prefix?: string;
  suffix?: string;
  snippet?: string;
  placeholder?: string;
  description: string;
  badge?: string;
}

interface QuickCommandsBoxProps {
  onApplyCommand: (command: QuickCommand) => void;
  className?: string;
}

export const QUICK_COMMANDS: QuickCommand[] = [
  // Formatting
  {
    id: 'bold',
    label: 'Bold',
    category: 'Formatting',
    icon: Bold,
    prefix: '**',
    suffix: '**',
    placeholder: 'bold text',
    description: 'Wrap text in **bold** asterisks',
  },
  {
    id: 'italic',
    label: 'Italic',
    category: 'Formatting',
    icon: Italic,
    prefix: '*',
    suffix: '*',
    placeholder: 'italic text',
    description: 'Wrap text in *italic* asterisks',
  },
  {
    id: 'strikethrough',
    label: 'Strike',
    category: 'Formatting',
    icon: Strikethrough,
    prefix: '~~',
    suffix: '~~',
    placeholder: 'strikethrough text',
    description: 'Wrap text in ~~strikethrough~~ tildes',
  },
  {
    id: 'inline-code',
    label: 'Inline Code',
    category: 'Formatting',
    icon: Code,
    prefix: '`',
    suffix: '`',
    placeholder: 'code_identifier',
    description: 'Wrap text in inline `code` backticks',
  },
  {
    id: 'link',
    label: 'Hyperlink',
    category: 'Formatting',
    icon: Link,
    prefix: '[',
    suffix: '](https://example.com)',
    placeholder: 'Link Text',
    description: 'Insert markdown [Link](url)',
  },
  {
    id: 'divider',
    label: 'Divider',
    category: 'Formatting',
    icon: Minus,
    snippet: '\n---\n',
    description: 'Insert horizontal divider line',
  },

  // Headings
  {
    id: 'h1',
    label: 'H1 Header',
    category: 'Headings',
    icon: Heading1,
    prefix: '# ',
    suffix: '',
    placeholder: 'Heading 1 Title',
    description: 'Top-level document title',
  },
  {
    id: 'h2',
    label: 'H2 Section',
    category: 'Headings',
    icon: Heading2,
    prefix: '## ',
    suffix: '',
    placeholder: 'Section Title',
    description: 'Main content section',
  },
  {
    id: 'h3',
    label: 'H3 Subsection',
    category: 'Headings',
    icon: Heading3,
    prefix: '### ',
    suffix: '',
    placeholder: 'Subsection Title',
    description: 'Sub-topic or functional breakdown',
  },
  {
    id: 'h4',
    label: 'H4 Minor',
    category: 'Headings',
    icon: Heading4,
    prefix: '#### ',
    suffix: '',
    placeholder: 'Minor Header',
    description: 'Detailed criteria or bullet header',
  },

  // Lists & Tasks
  {
    id: 'bullet-list',
    label: 'Bullet List',
    category: 'Lists',
    icon: List,
    prefix: '- ',
    suffix: '',
    placeholder: 'Bullet list item',
    description: 'Unordered bullet list point',
  },
  {
    id: 'numbered-list',
    label: 'Numbered List',
    category: 'Lists',
    icon: ListOrdered,
    prefix: '1. ',
    suffix: '',
    placeholder: 'Numbered step',
    description: 'Ordered sequential list step',
  },
  {
    id: 'checklist-item',
    label: 'Task Checkbox',
    category: 'Lists',
    icon: CheckSquare,
    prefix: '- [ ] ',
    suffix: '',
    placeholder: 'Actionable deployment checklist item',
    description: 'Interactive checklist task item',
  },
  {
    id: 'blockquote',
    label: 'Blockquote',
    category: 'Lists',
    icon: Quote,
    prefix: '> ',
    suffix: '',
    placeholder: 'Quoted context or reference statement',
    description: 'Indented blockquote banner',
  },

  // Structure & Tables
  {
    id: 'table-2x3',
    label: 'Comparison Table',
    category: 'Tables',
    icon: TableIcon,
    snippet: `| Evaluation Metric | Option A (Chosen) | Option B (Alternative) |
| :--- | :--- | :--- |
| **Latency** | < 2ms IPC | 25ms Network RTT |
| **Operational Overhead** | Zero daemon | Container cluster |
| **Data Integrity** | ACID WAL | Eventual consistency |`,
    description: 'Multi-column trade-off comparison matrix',
  },
  {
    id: 'table-key-value',
    label: 'Key-Value Table',
    category: 'Tables',
    icon: TableIcon,
    snippet: `| Parameter | Type | Required | Description |
| :--- | :--- | :--- | :--- |
| \`id\` | string | Yes | Unique resource UUID |
| \`status\` | enum | Yes | Current lifecycle state |
| \`retry_count\` | integer | No | Max automated retry attempts |`,
    description: 'API parameter or schema definition table',
  },

  // Diagrams & Trees
  {
    id: 'folder-tree-diagram',
    label: 'Directory Tree',
    category: 'Diagrams',
    icon: FolderTree,
    badge: 'Popular',
    snippet: `\`\`\`text
my-project-root/
├── app/                  # Application routing & server mutations
│   ├── actions/          # Atomic server actions & IPC handlers
│   └── api/              # RESTful controller endpoints
├── src/
│   ├── components/       # Modular UI & interactive presentation primitives
│   ├── lib/              # Client state, storage engines, & API clients
│   └── types/            # Strict TypeScript domain interfaces
├── lib/
│   ├── db/               # SQLite database schemas, migrations, & WAL
│   └── utils/            # Cross-cutting serialization & crypto helpers
├── tests/                # Automated verification suites
└── config/               # Build & runtime configurations
\`\`\``,
    description: 'Hierarchical codebase folder and module layout tree',
  },
  {
    id: 'mermaid-flowchart',
    label: 'Mermaid Flowchart',
    category: 'Diagrams',
    icon: Layers,
    snippet: `\`\`\`mermaid
graph TD
    Client[Web Client] -->|HTTP / API| Gateway[API Gateway]
    Gateway --> Service[Core Service Engine]
    Service --> Cache[(Memory Cache)]
    Service --> DB[(SQLite WAL Engine)]
\`\`\``,
    description: 'Reactive architecture flowchart diagram',
  },
  {
    id: 'mermaid-sequence',
    label: 'Sequence Diagram',
    category: 'Diagrams',
    icon: GitCommit,
    snippet: `\`\`\`mermaid
sequenceDiagram
    autonumber
    Client->>Gateway: POST /api/v1/checkout
    Gateway->>DB: Verify Inventory
    DB-->>Gateway: In Stock
    Gateway-->>Client: 200 OK (Confirmed)
\`\`\``,
    description: 'Client-server handshake & request lifecycle',
  },

  // Callouts & Alerts
  {
    id: 'callout-note',
    label: 'Callout [!NOTE]',
    category: 'Callouts',
    icon: AlertCircle,
    snippet: `> [!NOTE]
> Helpful background context, architectural rationale, or reference link.`,
    description: 'GitHub-style blue Note alert banner',
  },
  {
    id: 'callout-tip',
    label: 'Callout [!TIP]',
    category: 'Callouts',
    icon: Lightbulb,
    snippet: `> [!TIP]
> Optimization best practice or zero-friction configuration recommendation.`,
    description: 'GitHub-style green Tip alert banner',
  },
  {
    id: 'callout-important',
    label: 'Callout [!IMPORTANT]',
    category: 'Callouts',
    icon: Flame,
    snippet: `> [!IMPORTANT]
> Essential production requirement or mandatory pre-flight checklist.`,
    description: 'GitHub-style purple Important alert banner',
  },
  {
    id: 'callout-warning',
    label: 'Callout [!WARNING]',
    category: 'Callouts',
    icon: AlertTriangle,
    snippet: `> [!WARNING]
> Breaking change, backward compatibility caution, or rate limit caveat.`,
    description: 'GitHub-style amber Warning alert banner',
  },

  // Code & Advanced
  {
    id: 'code-ts',
    label: 'TypeScript Block',
    category: 'Code',
    icon: FileCode,
    snippet: `\`\`\`typescript
export interface ServiceResponse<T> {
  success: boolean;
  data?: T;
  error?: string;
  latency_ms: number;
}
\`\`\``,
    description: 'Syntax-highlighted TypeScript code block',
  },
  {
    id: 'code-bash',
    label: 'Bash Command',
    category: 'Code',
    icon: FileCode,
    snippet: `\`\`\`bash
# Install dependencies and launch dev cluster
npm install
npm run dev
\`\`\``,
    description: 'Terminal command block',
  },
  {
    id: 'masked-env-secret',
    label: 'Masked .env Secret',
    category: 'Code',
    icon: Shield,
    snippet: `\`\`\`env
# Masked Secrets (Click eye icon in preview to reveal)
DATABASE_URL=sqlite:///data/vault.db
APP_SECRET=production_secret_token_key_99
\`\`\``,
    description: 'Protected environment variables with toggle reveal',
  },
  {
    id: 'collapsible-details',
    label: 'Collapsible <details>',
    category: 'Code',
    icon: FileText,
    snippet: `<details>
<summary>Click to view full trace logs / debug payload</summary>

\`\`\`json
{
  "timestamp": "${new Date().toISOString()}",
  "status": "healthy",
  "queries_per_second": 1280
}
\`\`\`

</details>`,
    description: 'Collapsible dropdown accordion section',
  },
];

const CATEGORIES = [
  'All',
  'Formatting',
  'Headings',
  'Lists',
  'Tables',
  'Diagrams',
  'Callouts',
  'Code',
] as const;

export const QuickCommandsBox: React.FC<QuickCommandsBoxProps> = ({
  onApplyCommand,
  className = '',
}) => {
  const [isExpanded, setIsExpanded] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState('');

  // Frequently used quick buttons for the compact bottom bar
  const pinnedCommands = useMemo(() => {
    return [
      'bold',
      'italic',
      'inline-code',
      'h2',
      'h3',
      'bullet-list',
      'checklist-item',
      'table-2x3',
      'folder-tree-diagram',
      'callout-note',
      'code-ts',
      'collapsible-details',
    ]
      .map((id) => QUICK_COMMANDS.find((cmd) => cmd.id === id))
      .filter((cmd): cmd is QuickCommand => cmd !== undefined);
  }, []);

  const filteredCommands = useMemo(() => {
    return QUICK_COMMANDS.filter((cmd) => {
      const matchesCategory =
        selectedCategory === 'All' || cmd.category === selectedCategory;
      const matchesSearch =
        !searchQuery.trim() ||
        cmd.label.toLowerCase().includes(searchQuery.toLowerCase()) ||
        cmd.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
        cmd.category.toLowerCase().includes(searchQuery.toLowerCase());
      return matchesCategory && matchesSearch;
    });
  }, [selectedCategory, searchQuery]);

  return (
    <div
      className={`border-t border-zinc-200 dark:border-zinc-800 bg-zinc-50/95 dark:bg-zinc-900/95 backdrop-blur-xs flex flex-col flex-shrink-0 transition-all z-20 ${className}`}
      id="quick-commands-box"
    >
      {/* Expanded Grid Panel */}
      {isExpanded && (
        <div className="p-3 border-b border-zinc-200/80 dark:border-zinc-800/80 max-h-64 sm:max-h-80 overflow-y-auto space-y-2.5">
          {/* Search & Filter Header */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="relative flex-1 min-w-[180px] max-w-sm">
              <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-zinc-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search markdown commands (e.g. tree, table, alert)..."
                className="w-full pl-8 pr-3 py-1 text-xs rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-800 dark:text-zinc-200 focus:outline-none focus:ring-1 focus:ring-indigo-500 placeholder:text-zinc-400 shadow-2xs"
                autoFocus
              />
            </div>

            {/* Category Filter Chips */}
            <div className="flex items-center gap-1 overflow-x-auto py-0.5 max-w-full">
              {CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-2 py-0.5 rounded-full text-[0.625rem] font-medium transition flex-shrink-0 ${
                    selectedCategory === cat
                      ? 'bg-indigo-600 text-white font-semibold shadow-2xs'
                      : 'bg-zinc-200/70 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400 hover:bg-zinc-300/80 dark:hover:bg-zinc-700 hover:text-zinc-800 dark:hover:text-zinc-200'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          {/* Commands Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-2 pt-1">
            {filteredCommands.length === 0 ? (
              <div className="col-span-full py-4 text-center text-xs text-zinc-400">
                No markdown commands found matching "{searchQuery}".
              </div>
            ) : (
              filteredCommands.map((cmd) => {
                const Icon = cmd.icon;
                return (
                  <button
                    key={cmd.id}
                    type="button"
                    onClick={() => {
                      onApplyCommand(cmd);
                    }}
                    className="flex items-center gap-2 p-2 rounded-lg border border-zinc-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-800/80 hover:border-indigo-400 dark:hover:border-indigo-500 hover:bg-indigo-50/50 dark:hover:bg-indigo-950/40 text-left transition shadow-2xs group"
                    title={cmd.description}
                  >
                    <div className="w-6 h-6 rounded-md bg-zinc-100 dark:bg-zinc-700/60 flex items-center justify-center flex-shrink-0 group-hover:bg-indigo-600 group-hover:text-white text-zinc-600 dark:text-zinc-300 transition-colors">
                      <Icon className="w-3.5 h-3.5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className="text-xs font-semibold text-zinc-800 dark:text-zinc-200 truncate group-hover:text-indigo-600 dark:group-hover:text-indigo-400">
                          {cmd.label}
                        </span>
                        {cmd.badge && (
                          <span className="text-[0.5625rem] px-1 py-0.2 rounded bg-emerald-100 dark:bg-emerald-950/80 text-emerald-700 dark:text-emerald-300 font-mono font-bold">
                            {cmd.badge}
                          </span>
                        )}
                      </div>
                      <p className="text-[0.625rem] text-zinc-400 truncate mt-0.5">
                        {cmd.description}
                      </p>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* Compact Bottom Ribbon */}
      <div className="px-2.5 py-1.5 flex items-center justify-between gap-1 sm:gap-2">
        {/* Left Side: Pinned Quick Command Buttons */}
        <div className="flex items-center gap-1 overflow-x-auto min-w-0 py-0.5 pr-2 scrollbar-none">
          <div className="flex items-center gap-1 text-[0.6875rem] font-bold text-zinc-400 dark:text-zinc-500 uppercase tracking-wider mr-1 flex-shrink-0 select-none">
            <Sparkles className="w-3.5 h-3.5 text-indigo-500" />
            <span className="hidden sm:inline">Quick Commands</span>
          </div>

          {pinnedCommands.map((cmd) => {
            const Icon = cmd.icon;
            return (
              <button
                key={cmd.id}
                type="button"
                onClick={() => onApplyCommand(cmd)}
                className="flex items-center gap-1 px-2 py-1 rounded-md bg-white dark:bg-zinc-800 border border-zinc-200/80 dark:border-zinc-700/80 hover:bg-indigo-50 dark:hover:bg-indigo-950/50 hover:border-indigo-300 dark:hover:border-indigo-600 text-zinc-700 dark:text-zinc-300 hover:text-indigo-600 dark:hover:text-indigo-400 text-xs font-medium shadow-2xs transition flex-shrink-0"
                title={`${cmd.label} - ${cmd.description}`}
              >
                <Icon className="w-3 h-3 text-zinc-500 group-hover:text-indigo-500" />
                <span className="text-[0.6875rem]">{cmd.label}</span>
              </button>
            );
          })}
        </div>

        {/* Right Side: Toggle Expand/Collapse Drawer Button */}
        <button
          type="button"
          onClick={() => setIsExpanded((prev) => !prev)}
          className="flex items-center gap-1 px-2.5 py-1 rounded-md bg-indigo-50 dark:bg-indigo-950/60 hover:bg-indigo-100 dark:hover:bg-indigo-900/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200/70 dark:border-indigo-800/70 text-xs font-semibold shadow-2xs transition flex-shrink-0"
          title={isExpanded ? 'Collapse Quick Commands Box' : 'Open All Markdown Commands Box'}
          id="toggle-quick-commands-box-btn"
        >
          <span>{isExpanded ? 'Collapse' : `All Commands (${QUICK_COMMANDS.length})`}</span>
          {isExpanded ? (
            <ChevronDown className="w-3.5 h-3.5" />
          ) : (
            <ChevronUp className="w-3.5 h-3.5" />
          )}
        </button>
      </div>
    </div>
  );
};
