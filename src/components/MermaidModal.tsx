import React, { useState, useEffect, useRef } from 'react';
import mermaid from 'mermaid';
import { applyFlowchartDescriptions, parseFlowchartModel } from '../lib/flowchart';
import { FlowPointDescriptions } from './FlowPointDescriptions';
import { MermaidVisualBuilder } from './MermaidVisualBuilder';
import {
  X,
  Check,
  AlertCircle,
  Maximize2,
  Minimize2,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Sparkles,
  Layers,
  Database,
  GitCommit,
  Code2,
  Download,
  Copy,
  Workflow,
} from 'lucide-react';

interface MermaidModalProps {
  isOpen: boolean;
  initialChart: string;
  onClose: () => void;
  onSave?: (updatedChart: string) => void;
  initialEditorMode?: 'build' | 'code';
}

// Preset templates for rapid diagram architecture
const PRESET_TEMPLATES: Record<string, { name: string; template: string; icon: string }> = {
  flowchart_lr: {
    name: 'Flowchart (Left-Right)',
    icon: 'Layers',
    template: `graph LR
    Client[Web Client] -->|HTTPS REST| Gateway[API Gateway]
    Gateway --> Auth[Auth Service]
    Gateway --> Service[Core Service]
    Service --> Cache[(Redis Cache)]
    Service --> DB[(SQLite WAL DB)]`,
  },
  flowchart_td: {
    name: 'Flowchart (Top-Down)',
    icon: 'Layers',
    template: `graph TD
    A[Client Request] --> B{Valid Auth Token?}
    B -->|Yes| C[Execute API Handler]
    B -->|No| D[Return 401 Unauthorized]
    C --> E[(SQLite DB)]
    E --> F[200 OK Response]`,
  },
  sequence: {
    name: 'Sequence Flow',
    icon: 'GitCommit',
    template: `sequenceDiagram
    autonumber
    actor User
    participant App as Web Client
    participant API as Server API
    participant DB as SQLite WAL

    User->>App: Click Save Document
    App->>API: POST /api/documents (JSON)
    activate API
    API->>DB: UPSERT INTO documents
    DB-->>API: 1 Row Affected
    API-->>App: 200 OK { document }
    deactivate API
    App-->>User: Show "Saved" Badge`,
  },
  state: {
    name: 'State Machine',
    icon: 'Sparkles',
    template: `stateDiagram-v2
    [*] --> Draft
    Draft --> InReview: Submit for Review
    InReview --> Approved: Pass Architecture Review
    InReview --> ChangesRequested: Revisions Needed
    ChangesRequested --> Draft: Update ADR
    Approved --> Deployed: Production Release
    Deployed --> Deprecated: Lifecycle End
    Deprecated --> [*]`,
  },
  er: {
    name: 'Entity Relationship',
    icon: 'Database',
    template: `erDiagram
    PROJECT ||--o{ DOCUMENT : contains
    DOCUMENT ||--o{ ATTACHMENT : stores
    DOCUMENT {
        string id PK
        string project_id FK
        string title
        string stage
        string archetype
        string content_md
        datetime created_at
        datetime updated_at
    }
    PROJECT {
        string id PK
        string name
        string slug
    }`,
  },
  class_diagram: {
    name: 'Class Diagram',
    icon: 'Code2',
    template: `classDiagram
    class VaultDocument {
        +string id
        +string title
        +LifecycleStage stage
        +string content_md
        +save() Promise
        +extractFrontmatter()
    }
    class LifecycleStage {
        <<enumeration>>
        architecture
        development
        testing
        deployment
        operations
    }
    VaultDocument --> LifecycleStage`,
  },
};

function getPreferredEditorMode(chart: string): 'build' | 'code' {
  if (!chart.trim()) return 'build';
  const model = parseFlowchartModel(chart);
  return model && !model.hasAdvancedSyntax ? 'build' : 'code';
}

export const MermaidModal: React.FC<MermaidModalProps> = ({
  isOpen,
  initialChart,
  onClose,
  onSave,
  initialEditorMode,
}) => {
  const [chartCode, setChartCode] = useState(initialChart);
  const [svgOutput, setSvgOutput] = useState<string>('');
  const [renderError, setRenderError] = useState<string | null>(null);
  const [zoomLevel, setZoomLevel] = useState(1);
  const [copied, setCopied] = useState(false);
  const [editorMode, setEditorMode] = useState<'build' | 'code'>('build');
  const [isFullscreen, setIsFullscreen] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  // Initialize and reset code on modal open
  useEffect(() => {
    if (isOpen) {
      setChartCode(initialChart.trim());
      setZoomLevel(1);
      setRenderError(null);
      setEditorMode(initialEditorMode || getPreferredEditorMode(initialChart));
    }
  }, [isOpen, initialChart, initialEditorMode]);

  // Live rendering on code change with debounce
  useEffect(() => {
    if (!isOpen) return;

    let isMounted = true;
    const timer = setTimeout(async () => {
      if (!chartCode.trim()) {
        setSvgOutput('');
        setRenderError(null);
        return;
      }

      try {
        const tempId = `mermaid_editor_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
        const { svg } = await mermaid.render(tempId, applyFlowchartDescriptions(chartCode.trim()));
        if (isMounted) {
          setSvgOutput(svg);
          setRenderError(null);
        }
      } catch (err: unknown) {
        if (isMounted) {
          const msg = err instanceof Error ? err.message : 'Invalid Mermaid syntax';
          setRenderError(msg);
        }
      }
    }, 150);

    return () => {
      isMounted = false;
      clearTimeout(timer);
    };
  }, [chartCode, isOpen]);

  if (!isOpen) return null;

  // Insert helper text into current cursor position
  const insertHelper = (text: string) => {
    const textarea = textareaRef.current;
    if (!textarea) {
      setChartCode((prev) => prev + '\n' + text);
      return;
    }

    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const before = chartCode.substring(0, start);
    const after = chartCode.substring(end);

    const updated = before + text + after;
    setChartCode(updated);

    requestAnimationFrame(() => {
      textarea.focus();
      const nextPos = start + text.length;
      textarea.setSelectionRange(nextPos, nextPos);
    });
  };

  // Copy Mermaid source code
  const handleCopyCode = () => {
    navigator.clipboard.writeText(chartCode.trim());
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  // Download SVG
  const handleDownloadSvg = () => {
    if (!svgOutput) return;
    const blob = new Blob([svgOutput], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `diagram-${Date.now()}.svg`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // Save changes
  const handleApply = () => {
    if (onSave) {
      onSave(chartCode.trim());
    }
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-3 sm:p-6 overflow-hidden">
      <div
        className={`bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200 dark:border-zinc-800 shadow-2xl flex flex-col transition-all duration-200 ${
          isFullscreen ? 'w-full h-full rounded-none' : 'w-full max-w-6xl h-[90vh]'
        }`}
      >
        {/* Header Bar */}
        <div className="p-4 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between flex-shrink-0 bg-zinc-50/70 dark:bg-zinc-900/50">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-purple-600/10 dark:bg-purple-500/20 text-purple-600 dark:text-purple-400 flex items-center justify-center font-bold text-sm">
              <Layers className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-zinc-900 dark:text-white flex items-center gap-2">
                <span>Visual Diagram Builder</span>
                <span className="text-[0.625rem] px-2 py-0.5 rounded-full bg-purple-50 dark:bg-purple-950/60 text-purple-600 dark:text-purple-400 font-mono font-medium border border-purple-200 dark:border-purple-800/60">
                  Live Preview
                </span>
              </h2>
              <p className="text-[0.6875rem] text-zinc-400">
                Build flowcharts with flow points, connections, and descriptions. No Mermaid syntax required.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {/* Fullscreen Toggle */}
            <button
              type="button"
              onClick={() => setIsFullscreen(!isFullscreen)}
              className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition"
              title={isFullscreen ? 'Exit Fullscreen' : 'Fullscreen'}
            >
              {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            </button>

            {/* Close Button */}
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition"
              title="Close modal"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Preset Archetypes Bar */}
        <div className="px-4 py-2 border-b border-zinc-200/80 dark:border-zinc-800/80 bg-zinc-100/60 dark:bg-zinc-900/30 flex items-center gap-2 overflow-x-auto text-xs">
          <span className="text-[0.6875rem] font-semibold text-zinc-500 uppercase tracking-wider flex-shrink-0">
            Templates:
          </span>
          {Object.entries(PRESET_TEMPLATES).map(([key, item]) => (
            <button
              key={key}
              type="button"
              onClick={() => {
                setChartCode(item.template);
                setEditorMode(getPreferredEditorMode(item.template));
              }}
              className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 hover:bg-purple-50 dark:hover:bg-purple-950/40 hover:text-purple-600 dark:hover:text-purple-400 text-zinc-700 dark:text-zinc-300 text-[0.6875rem] font-medium transition flex-shrink-0 shadow-2xs"
            >
              <span>{item.name}</span>
            </button>
          ))}
        </div>

        {/* Quick Syntax Insertion Palette */}
        {editorMode === 'code' && (
        <div className="px-4 py-2 border-b border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950/60 flex items-center gap-1.5 overflow-x-auto text-[0.6875rem]">
          <span className="text-zinc-400 font-medium mr-1 flex-shrink-0">Add Element:</span>

          <button
            type="button"
            onClick={() => insertHelper('    Node[Process Step]')}
            className="px-2 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800 hover:bg-indigo-50 dark:hover:bg-indigo-950 text-zinc-700 dark:text-zinc-300 font-mono transition"
            title="Add rectangle node"
          >
            [Rectangle]
          </button>

          <button
            type="button"
            onClick={() => insertHelper('    DB[(Database / Cache)]')}
            className="px-2 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800 hover:bg-indigo-50 dark:hover:bg-indigo-950 text-zinc-700 dark:text-zinc-300 font-mono transition"
            title="Add database cylinder"
          >
            [(Database)]
          </button>

          <button
            type="button"
            onClick={() => insertHelper('    Dec{Decision?}')}
            className="px-2 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800 hover:bg-indigo-50 dark:hover:bg-indigo-950 text-zinc-700 dark:text-zinc-300 font-mono transition"
            title="Add decision diamond"
          >
            {'{Decision}'}
          </button>

          <button
            type="button"
            onClick={() => insertHelper('    Start([Start / End])')}
            className="px-2 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800 hover:bg-indigo-50 dark:hover:bg-indigo-950 text-zinc-700 dark:text-zinc-300 font-mono transition"
            title="Add stadium / pill node"
          >
            ([Stadium])
          </button>

          <span className="text-zinc-300 dark:text-zinc-700 mx-1">|</span>

          <button
            type="button"
            onClick={() => insertHelper(' --> ')}
            className="px-2 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800 hover:bg-indigo-50 dark:hover:bg-indigo-950 text-zinc-700 dark:text-zinc-300 font-mono transition"
            title="Add arrow connector"
          >
            --&gt;
          </button>

          <button
            type="button"
            onClick={() => insertHelper(' -->|Label| ')}
            className="px-2 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800 hover:bg-indigo-50 dark:hover:bg-indigo-950 text-zinc-700 dark:text-zinc-300 font-mono transition"
            title="Add labeled connector"
          >
            --&gt;|Label|
          </button>

          <button
            type="button"
            onClick={() => insertHelper(' -.->|Async| ')}
            className="px-2 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800 hover:bg-indigo-50 dark:hover:bg-indigo-950 text-zinc-700 dark:text-zinc-300 font-mono transition"
            title="Add dotted async connector"
          >
            -.-&gt;|Async|
          </button>

          <button
            type="button"
            onClick={() => insertHelper(' ==> ')}
            className="px-2 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800 hover:bg-indigo-50 dark:hover:bg-indigo-950 text-zinc-700 dark:text-zinc-300 font-mono transition"
            title="Add thick connector"
          >
            ==&gt;
          </button>

          <span className="text-zinc-300 dark:text-zinc-700 mx-1">|</span>

          <button
            type="button"
            onClick={() => insertHelper('\n    subgraph ClusterName [Group Title]\n        InnerNode[Component]\n    end\n')}
            className="px-2 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800 hover:bg-indigo-50 dark:hover:bg-indigo-950 text-zinc-700 dark:text-zinc-300 font-mono transition"
            title="Add subgraph cluster"
          >
            subgraph
          </button>
        </div>
        )}

        {/* Main Split Body */}
        <div className="flex-1 flex flex-col md:flex-row overflow-hidden">
          {/* Left: Visual Builder or Advanced Code */}
          <div className="w-full md:w-1/2 flex flex-col border-b md:border-b-0 md:border-r border-zinc-200 dark:border-zinc-800 h-1/2 md:h-full bg-zinc-50/50 dark:bg-zinc-950/50">
            <div className="px-3 py-2 border-b border-zinc-200/80 dark:border-zinc-800/80 flex items-center justify-between gap-2">
              <div className="flex items-center bg-zinc-100 dark:bg-zinc-800 p-0.5 rounded-lg text-[0.6875rem] font-semibold">
                <button
                  type="button"
                  onClick={() => setEditorMode('build')}
                  className={`flex items-center gap-1 px-2.5 py-1 rounded-md transition ${
                    editorMode === 'build'
                      ? 'bg-white dark:bg-zinc-700 text-zinc-900 dark:text-zinc-100 shadow-2xs'
                      : 'text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200'
                  }`}
                >
                  <Workflow className="w-3 h-3" />
                  <span>Build</span>
                </button>
                <button
                  type="button"
                  onClick={() => setEditorMode('code')}
                  className={`flex items-center gap-1 px-2.5 py-1 rounded-md transition ${
                    editorMode === 'code'
                      ? 'bg-white dark:bg-zinc-700 text-zinc-900 dark:text-zinc-100 shadow-2xs'
                      : 'text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200'
                  }`}
                >
                  <Code2 className="w-3 h-3" />
                  <span>Advanced Code</span>
                </button>
              </div>

              {editorMode === 'code' && (
                <button
                  type="button"
                  onClick={handleCopyCode}
                  className="flex items-center gap-1 text-[0.6875rem] text-zinc-500 hover:text-indigo-600 dark:hover:text-indigo-400 transition"
                >
                  {copied ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
                  <span>{copied ? 'Copied' : 'Copy'}</span>
                </button>
              )}
            </div>

            {editorMode === 'build' ? (
              <MermaidVisualBuilder
                chart={chartCode}
                onChange={setChartCode}
                onSwitchToCode={() => setEditorMode('code')}
              />
            ) : (
              <>
                <textarea
                  ref={textareaRef}
                  value={chartCode}
                  onChange={(e) => setChartCode(e.target.value)}
                  placeholder="Enter Mermaid diagram code..."
                  spellCheck={false}
                  className="flex-1 w-full p-4 font-mono text-xs leading-relaxed text-zinc-900 dark:text-zinc-100 bg-transparent resize-none focus:outline-none placeholder:text-zinc-400"
                />

                <FlowPointDescriptions
                  chart={chartCode}
                  onChange={setChartCode}
                  compact
                  className="mx-3 mb-3 flex-shrink-0"
                />
              </>
            )}

            {/* Error banner if syntax fails */}
            {renderError && (
              <div className="p-3 bg-amber-500/10 border-t border-amber-300/40 text-amber-800 dark:text-amber-200 text-xs font-mono flex items-start gap-2 max-h-28 overflow-y-auto">
                <AlertCircle className="w-4 h-4 text-amber-500 flex-shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold">Syntax Check</p>
                  <p className="text-[0.6875rem] opacity-90">{renderError}</p>
                </div>
              </div>
            )}
          </div>

          {/* Right: Live Interactive SVG Preview Pane */}
          <div className="w-full md:w-1/2 flex flex-col h-1/2 md:h-full bg-white dark:bg-zinc-900">
            <div className="px-4 py-2 border-b border-zinc-200/80 dark:border-zinc-800/80 flex items-center justify-between text-xs font-semibold text-zinc-600 dark:text-zinc-400 bg-zinc-50/50 dark:bg-zinc-900/50">
              <span>Rendered Preview</span>

              {/* Zoom & View Controls */}
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setZoomLevel((z) => Math.max(0.4, z - 0.2))}
                  className="p-1 rounded hover:bg-zinc-200 dark:hover:bg-zinc-800 text-zinc-600 dark:text-zinc-400"
                  title="Zoom Out"
                >
                  <ZoomOut className="w-3.5 h-3.5" />
                </button>
                <span className="text-[0.6875rem] font-mono w-10 text-center text-zinc-500">
                  {Math.round(zoomLevel * 100)}%
                </span>
                <button
                  type="button"
                  onClick={() => setZoomLevel((z) => Math.min(2.5, z + 0.2))}
                  className="p-1 rounded hover:bg-zinc-200 dark:hover:bg-zinc-800 text-zinc-600 dark:text-zinc-400"
                  title="Zoom In"
                >
                  <ZoomIn className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => setZoomLevel(1)}
                  className="p-1 rounded hover:bg-zinc-200 dark:hover:bg-zinc-800 text-zinc-600 dark:text-zinc-400 ml-1"
                  title="Reset Zoom"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={handleDownloadSvg}
                  className="flex items-center gap-1 ml-2 px-2 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-zinc-700 dark:text-zinc-300 text-[0.6875rem]"
                  title="Download diagram as SVG"
                >
                  <Download className="w-3 h-3" />
                  <span className="hidden sm:inline">SVG</span>
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-auto p-6 flex items-center justify-center bg-zinc-50/20 dark:bg-zinc-950/20">
              {svgOutput ? (
                <div
                  style={{ transform: `scale(${zoomLevel})`, transformOrigin: 'center center' }}
                  className="transition-transform duration-100 max-w-full [&>svg]:max-w-full [&>svg]:h-auto"
                  dangerouslySetInnerHTML={{ __html: svgOutput }}
                />
              ) : (
                <div className="text-center text-xs text-zinc-400">
                  <Layers className="w-8 h-8 text-zinc-300 dark:text-zinc-700 mx-auto mb-2" />
                  <span>Enter valid Mermaid syntax to see preview</span>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Modal Action Footer */}
        <div className="p-4 border-t border-zinc-200 dark:border-zinc-800 flex items-center justify-between flex-shrink-0 bg-zinc-50/70 dark:bg-zinc-900/50">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg border border-zinc-200 dark:border-zinc-700 text-xs font-medium text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition"
          >
            Cancel
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleApply}
              disabled={!!renderError || !chartCode.trim()}
              className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-semibold shadow-xs transition"
            >
              <Check className="w-4 h-4" />
              <span>Apply Changes to Document</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
