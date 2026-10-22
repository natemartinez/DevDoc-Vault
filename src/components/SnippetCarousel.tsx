import React, { useRef, useState } from 'react';
import {
  Layers,
  Shield,
  CheckCircle2,
  FileCode,
  GitCommit,
  Code2,
  Scale,
  Table,
  Clock,
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  Sparkles,
  Plus,
  FolderTree,
} from 'lucide-react';

export interface SnippetOption {
  id: string;
  title: string;
  category: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
  colorClass: string;
  bgClass: string;
  badgeClass: string;
  snippet: string;
  selectOffsetStart?: number;
  selectOffsetEnd?: number;
  isMermaid?: boolean;
}

interface SnippetCarouselProps {
  onInsertSnippet: (snippet: string, selectStart?: number, selectEnd?: number) => void;
  onOpenMermaidStudio?: () => void;
  documentTitle?: string;
}

export const SnippetCarousel: React.FC<SnippetCarouselProps> = ({
  onInsertSnippet,
  onOpenMermaidStudio,
  documentTitle,
}) => {
  const scrollRef = useRef<HTMLDivElement>(null);
  const [isCollapsed, setIsCollapsed] = useState(true);
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(true);

  const snippets: SnippetOption[] = [
    {
      id: 'mermaid-flowchart',
      title: 'Mermaid Flowchart',
      category: 'Architecture',
      description: 'System services, API gateways, & database flow',
      icon: Layers,
      colorClass: 'text-purple-600 dark:text-purple-400',
      bgClass: 'bg-purple-50 dark:bg-purple-950/40 border-purple-200 dark:border-purple-800/60',
      badgeClass: 'bg-purple-100 dark:bg-purple-900/60 text-purple-700 dark:text-purple-300',
      snippet: '```mermaid\ngraph TD\n    Client[Web App] --> Gateway[API Gateway]\n    Gateway --> Service[Core Service]\n    Service --> DB[(SQLite WAL)]\n```',
      selectOffsetStart: 20,
      selectOffsetEnd: 110,
      isMermaid: true,
    },
    {
      id: 'mermaid-sequence',
      title: 'Sequence Diagram',
      category: 'Architecture',
      description: 'Client-server handshake & request lifecycles',
      icon: GitCommit,
      colorClass: 'text-indigo-600 dark:text-indigo-400',
      bgClass: 'bg-indigo-50 dark:bg-indigo-950/40 border-indigo-200 dark:border-indigo-800/60',
      badgeClass: 'bg-indigo-100 dark:bg-indigo-900/60 text-indigo-700 dark:text-indigo-300',
      snippet: '```mermaid\nsequenceDiagram\n    autonumber\n    Client->>Gateway: POST /api/v1/auth\n    Gateway->>DB: Verify Session\n    DB-->>Gateway: Session Active\n    Gateway-->>Client: 200 OK (JWT)\n```',
      selectOffsetStart: 23,
      selectOffsetEnd: 175,
      isMermaid: true,
    },
    {
      id: 'folder-tree',
      title: 'Directory Tree',
      category: 'Architecture',
      description: 'Hierarchical codebase folder and module layout',
      icon: FolderTree,
      colorClass: 'text-emerald-600 dark:text-emerald-400',
      bgClass: 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800/60',
      badgeClass: 'bg-emerald-100 dark:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300',
      snippet: '```text\nproject-root/\n├── app/                  # Routing & server entry points\n├── src/\n│   ├── components/       # Presentation UI & editors\n│   ├── lib/              # Client state, storage, & API clients\n│   └── types/            # TypeScript domain contracts\n├── lib/                  # Shared persistence & core utilities\n├── tests/                # Automated verification suites\n└── config/               # Build & runtime configurations\n```',
      selectOffsetStart: 8,
      selectOffsetEnd: 410,
    },
    {
      id: 'masked-env',
      title: 'Masked .env Secrets',
      category: 'Security',
      description: 'Protected environment variables with toggle reveal',
      icon: Shield,
      colorClass: 'text-amber-600 dark:text-amber-400',
      bgClass: 'bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800/60',
      badgeClass: 'bg-amber-100 dark:bg-amber-900/60 text-amber-700 dark:text-amber-300',
      snippet: '```env\n# Environment Configuration\nDATABASE_URL=sqlite:///data/vault.db\nSECRET_KEY=super_secret_production_token\nPORT=3000\n```',
      selectOffsetStart: 35,
      selectOffsetEnd: 125,
    },
    {
      id: 'checklist',
      title: 'Interactive Checklist',
      category: 'DevOps & QA',
      description: 'Clickable verification tasks & pre-flight steps',
      icon: CheckCircle2,
      colorClass: 'text-emerald-600 dark:text-emerald-400',
      bgClass: 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800/60',
      badgeClass: 'bg-emerald-100 dark:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300',
      snippet: '- [ ] Step 1: Pre-flight database schema migration check\n- [ ] Step 2: Warm in-memory cache & health probe\n- [ ] Step 3: Run canary smoke tests & verify WAL checkpoint',
      selectOffsetStart: 6,
      selectOffsetEnd: 55,
    },
    {
      id: 'frontmatter',
      title: 'Frontmatter Header',
      category: 'Metadata',
      description: 'YAML document status, version, and taxonomy tags',
      icon: FileCode,
      colorClass: 'text-blue-600 dark:text-blue-400',
      bgClass: 'bg-blue-50 dark:bg-blue-950/40 border-blue-200 dark:border-blue-800/60',
      badgeClass: 'bg-blue-100 dark:bg-blue-900/60 text-blue-700 dark:text-blue-300',
      snippet: `---\ntitle: ${documentTitle || 'Document Title'}\nstatus: approved\ntags: [architecture, storage, wal]\nversion: "1.0.0"\n---`,
      selectOffsetStart: 0,
      selectOffsetEnd: 80,
    },
    {
      id: 'api-spec',
      title: 'REST API Contract',
      category: 'Contracts',
      description: 'Endpoint spec with headers, payload, & responses',
      icon: Code2,
      colorClass: 'text-cyan-600 dark:text-cyan-400',
      bgClass: 'bg-cyan-50 dark:bg-cyan-950/40 border-cyan-200 dark:border-cyan-800/60',
      badgeClass: 'bg-cyan-100 dark:bg-cyan-900/60 text-cyan-700 dark:text-cyan-300',
      snippet: `### \`POST /api/v1/documents\`\n\n**Headers:**\n- \`Content-Type: application/json\`\n- \`Authorization: Bearer <token>\`\n\n**Request Payload:**\n\`\`\`json\n{\n  "title": "API Specification",\n  "stage": "development",\n  "content_md": "# Content..."\n}\n\`\`\`\n\n**Responses:**\n- \`201 Created\` - Document saved successfully.\n- \`400 Bad Request\` - Invalid JSON payload.`,
      selectOffsetStart: 0,
      selectOffsetEnd: 50,
    },
    {
      id: 'adr-matrix',
      title: 'ADR Decision Record',
      category: 'Architecture',
      description: 'Context, Decision, and Consequences framework',
      icon: Scale,
      colorClass: 'text-orange-600 dark:text-orange-400',
      bgClass: 'bg-orange-50 dark:bg-orange-950/40 border-orange-200 dark:border-orange-800/60',
      badgeClass: 'bg-orange-100 dark:bg-orange-900/60 text-orange-700 dark:text-orange-300',
      snippet: `## Context\nDescribe the technical dilemma, constraints, and business requirements.\n\n## Decision\nWe will adopt [Technology/Pattern] for local persistence.\n\n## Consequences\n- **Positive:** Low operational overhead, zero external dependencies.\n- **Trade-off:** Single writer SQLite concurrency model.`,
      selectOffsetStart: 11,
      selectOffsetEnd: 83,
    },
    {
      id: 'comparison-table',
      title: 'Comparison Matrix',
      category: 'Documentation',
      description: 'Structured comparison table for trade-off analysis',
      icon: Table,
      colorClass: 'text-violet-600 dark:text-violet-400',
      bgClass: 'bg-violet-50 dark:bg-violet-950/40 border-violet-200 dark:border-violet-800/60',
      badgeClass: 'bg-violet-100 dark:bg-violet-900/60 text-violet-700 dark:text-violet-300',
      snippet: `| Evaluation Metric | Option A (SQLite WAL) | Option B (PostgreSQL) |\n| :--- | :--- | :--- |\n| **Latency** | < 1ms read/write | 15-30ms network RTT |\n| **Deployment** | Single local binary | Dedicated cloud container |\n| **Concurrency** | 1 Writer, N Readers | High concurrent writers |`,
      selectOffsetStart: 0,
      selectOffsetEnd: 80,
    },
    {
      id: 'incident-postmortem',
      title: 'Incident Postmortem',
      category: 'DevOps & QA',
      description: 'Timestamped detection, triage, & root cause',
      icon: Clock,
      colorClass: 'text-rose-600 dark:text-rose-400',
      bgClass: 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800/60',
      badgeClass: 'bg-rose-100 dark:bg-rose-900/60 text-rose-700 dark:text-rose-300',
      snippet: `## Incident Postmortem\n- **Severity:** P2 (Degraded Latency)\n- **Duration:** 14 minutes\n\n### Timeline (UTC)\n- **14:02** - Automated telemetry flagged queue saturation.\n- **14:07** - Engineer identified uncheckpointed WAL file.\n- **14:12** - Manual PRAGMA wal_checkpoint(TRUNCATE) executed.\n\n### Action Items\n- [ ] Configure automatic hourly WAL checkpoint task.`,
      selectOffsetStart: 0,
      selectOffsetEnd: 70,
    },
    {
      id: 'callout-alert',
      title: 'Callout Notice',
      category: 'Documentation',
      description: 'High-visibility blockquote alert banner',
      icon: AlertTriangle,
      colorClass: 'text-yellow-600 dark:text-yellow-400',
      bgClass: 'bg-yellow-50 dark:bg-yellow-950/40 border-yellow-200 dark:border-yellow-800/60',
      badgeClass: 'bg-yellow-100 dark:bg-yellow-900/60 text-yellow-700 dark:text-yellow-300',
      snippet: `> [!IMPORTANT]\n> Production database changes require an approved maintenance window and pre-flight backup snapshot.`,
      selectOffsetStart: 16,
      selectOffsetEnd: 110,
    },
  ];

  const categories = ['all', 'Architecture', 'Security', 'DevOps & QA', 'Contracts', 'Metadata'];

  const filteredSnippets =
    selectedCategory === 'all'
      ? snippets
      : snippets.filter((s) => s.category.toLowerCase() === selectedCategory.toLowerCase());

  // Scroll handler to update arrows visibility
  const checkScrollState = () => {
    if (!scrollRef.current) return;
    const { scrollLeft, scrollWidth, clientWidth } = scrollRef.current;
    setCanScrollLeft(scrollLeft > 5);
    setCanScrollRight(scrollLeft < scrollWidth - clientWidth - 5);
  };

  const scrollBy = (offset: number) => {
    if (!scrollRef.current) return;
    scrollRef.current.scrollBy({ left: offset, behavior: 'smooth' });
    setTimeout(checkScrollState, 350);
  };

  if (isCollapsed) {
    return (
      <div className="border-b border-zinc-200/80 dark:border-zinc-800/80 bg-zinc-50/60 dark:bg-zinc-900/30 px-3 py-1.5 flex items-center justify-between gap-2 text-xs transition-all">
        <div className="flex items-center gap-1.5 overflow-x-auto min-w-0">
          <button
            type="button"
            onClick={() => setIsCollapsed(false)}
            className="flex items-center gap-1 text-[0.6875rem] font-bold uppercase tracking-wider text-zinc-600 dark:text-zinc-300 hover:text-indigo-600 dark:hover:text-indigo-400 mr-2 flex-shrink-0 transition"
            title="Expand component carousel"
          >
            <Sparkles className="w-3.5 h-3.5 text-indigo-500" />
            <span>Insert ({snippets.length})</span>
            <ChevronDown className="w-3.5 h-3.5 text-zinc-400" />
          </button>

          {/* Quick mini insert buttons for top snippets */}
          <div className="flex items-center gap-1.5 flex-shrink-0">
            {snippets.slice(0, 5).map((item) => {
              const Icon = item.icon;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() =>
                    onInsertSnippet(item.snippet, item.selectOffsetStart, item.selectOffsetEnd)
                  }
                  className="flex items-center gap-1 px-2 py-0.5 rounded-md bg-white dark:bg-zinc-800 border border-zinc-200/80 dark:border-zinc-700/80 hover:bg-indigo-50 dark:hover:bg-indigo-950/50 hover:text-indigo-600 dark:hover:text-indigo-400 text-zinc-700 dark:text-zinc-300 text-[0.6875rem] font-medium shadow-2xs transition"
                  title={`Insert ${item.title} at cursor`}
                >
                  <Icon className={`w-3 h-3 ${item.colorClass}`} />
                  <span>{item.title.replace('Mermaid ', '')}</span>
                </button>
              );
            })}

            {onOpenMermaidStudio && (
              <button
                type="button"
                onClick={onOpenMermaidStudio}
                className="flex items-center gap-1 px-2 py-0.5 rounded-md bg-purple-50 dark:bg-purple-950/40 border border-purple-200/80 dark:border-purple-800/60 hover:bg-purple-100 text-purple-700 dark:text-purple-300 text-[0.6875rem] font-medium shadow-2xs transition"
                title="Open Visual Diagram Builder"
              >
                <Layers className="w-3 h-3 text-purple-600 dark:text-purple-400" />
                <span>Diagram Builder</span>
              </button>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={() => setIsCollapsed(false)}
          className="flex items-center gap-1 px-2 py-0.5 rounded-md text-[0.6875rem] text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200 hover:bg-zinc-200/50 dark:hover:bg-zinc-800/50 transition flex-shrink-0"
          title="Expand carousel cards"
          id="expand-snippet-carousel-btn"
        >
          <span>Expand Carousel</span>
          <ChevronDown className="w-3.5 h-3.5" />
        </button>
      </div>
    );
  }

  return (
    <div className="border-b border-zinc-200/80 dark:border-zinc-800/80 bg-zinc-50/60 dark:bg-zinc-900/30 p-2.5 flex flex-col gap-2 transition-all">
      {/* Carousel Top Controls */}
      <div className="flex items-center justify-between px-1">
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1 text-[0.6875rem] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
            <Sparkles className="w-3.5 h-3.5 text-indigo-500" />
            <span>Insert Component Carousel</span>
          </div>

          {/* Category Filter Pills */}
          <div className="hidden sm:flex items-center gap-1 ml-2">
            {categories.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setSelectedCategory(cat)}
                className={`px-2 py-0.5 rounded-full text-[0.625rem] font-medium transition ${
                  selectedCategory === cat
                    ? 'bg-indigo-100 dark:bg-indigo-900/70 text-indigo-700 dark:text-indigo-300 font-semibold'
                    : 'text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200 hover:bg-zinc-200/60 dark:hover:bg-zinc-800/60'
                }`}
              >
                {cat === 'all' ? 'All' : cat}
              </button>
            ))}
          </div>
        </div>

        {/* Carousel Navigation Arrow Controls & Collapse Button */}
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => scrollBy(-260)}
            disabled={!canScrollLeft}
            className="p-1 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-700 disabled:opacity-30 disabled:pointer-events-none shadow-2xs transition"
            title="Scroll left"
          >
            <ChevronLeft className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => scrollBy(260)}
            disabled={!canScrollRight}
            className="p-1 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-700 disabled:opacity-30 disabled:pointer-events-none shadow-2xs transition"
            title="Scroll right"
          >
            <ChevronRight className="w-3.5 h-3.5" />
          </button>

          {/* Collapse Button */}
          <button
            type="button"
            onClick={() => setIsCollapsed(true)}
            className="flex items-center gap-1 px-2 py-1 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-700 text-[0.6875rem] font-medium shadow-2xs transition ml-1"
            title="Collapse component carousel"
            id="collapse-snippet-carousel-btn"
          >
            <ChevronUp className="w-3.5 h-3.5 text-zinc-500" />
            <span>Collapse</span>
          </button>
        </div>
      </div>

      {/* Horizontal Carousel Track */}
      <div
        ref={scrollRef}
        onScroll={checkScrollState}
        className="flex items-stretch gap-2.5 overflow-x-auto scroll-smooth pb-1 pt-0.5 px-0.5 snap-x snap-mandatory scrollbar-thin scrollbar-thumb-zinc-300 dark:scrollbar-thumb-zinc-700"
      >
        {filteredSnippets.map((item) => {
          const Icon = item.icon;
          return (
            <div
              key={item.id}
              className="w-56 sm:w-60 flex-shrink-0 snap-start rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/90 p-3 hover:border-indigo-400 dark:hover:border-indigo-600/80 hover:shadow-md transition-all group flex flex-col justify-between"
            >
              <div>
                <div className="flex items-start justify-between gap-1 mb-2">
                  <div className={`p-1.5 rounded-lg border ${item.bgClass}`}>
                    <Icon className={`w-4 h-4 ${item.colorClass}`} />
                  </div>
                  <span
                    className={`text-[0.5625rem] px-1.5 py-0.5 rounded-full font-mono font-medium ${item.badgeClass}`}
                  >
                    {item.category}
                  </span>
                </div>

                <h4 className="text-xs font-bold text-zinc-800 dark:text-zinc-100 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">
                  {item.title}
                </h4>
                <p className="text-[0.6875rem] text-zinc-500 dark:text-zinc-400 mt-1 line-clamp-2 leading-relaxed">
                  {item.description}
                </p>
              </div>

              <div className="mt-3 pt-2 border-t border-zinc-100 dark:border-zinc-800/80 flex items-center justify-between gap-1">
                <button
                  type="button"
                  onClick={() =>
                    onInsertSnippet(item.snippet, item.selectOffsetStart, item.selectOffsetEnd)
                  }
                  className="flex-1 flex items-center justify-center gap-1 py-1 px-2 rounded-lg bg-zinc-100 dark:bg-zinc-800 hover:bg-indigo-600 hover:text-white text-zinc-700 dark:text-zinc-200 text-[0.6875rem] font-medium transition shadow-2xs"
                  title="Insert into document at cursor"
                >
                  <Plus className="w-3 h-3" />
                  <span>Insert</span>
                </button>

                {item.isMermaid && onOpenMermaidStudio && (
                  <button
                    type="button"
                    onClick={onOpenMermaidStudio}
                    className="flex items-center gap-1 py-1 px-2 rounded-lg bg-purple-50 dark:bg-purple-950/60 hover:bg-purple-100 dark:hover:bg-purple-900/60 text-purple-700 dark:text-purple-300 text-[0.6875rem] font-medium border border-purple-200/80 dark:border-purple-800/60 transition"
                    title="Open Visual Diagram Builder"
                  >
                    <Layers className="w-3 h-3" />
                    <span>Build</span>
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
