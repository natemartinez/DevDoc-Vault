import React, { useState } from 'react';
import { MermaidBlock } from '../MermaidBlock';
import { MermaidModal } from '../MermaidModal';
import { Code, Eye, Sparkles, Edit3 } from 'lucide-react';

interface FlowchartBlockProps {
  content: string;
  isRenderMode?: boolean;
  onChange: (newContent: string) => void;
}

const PRESETS = [
  {
    id: 'client-server',
    label: 'Client-Server',
    code: `graph TD
    Client[Web Client] -->|HTTPS REST| Gateway[API Gateway]
    Gateway --> Service[Core Service]
    Service --> DB[(SQLite WAL DB)]`,
  },
  {
    id: 'microservices',
    label: 'Microservices',
    code: `graph LR
    Web[Web App] --> Auth[Auth Service]
    Web --> Order[Order Service]
    Auth --> DB1[(Auth DB)]
    Order --> DB2[(Order DB)]
    Order --> MQ[(Event Bus / Queue)]`,
  },
  {
    id: 'data-pipeline',
    label: 'Data Pipeline',
    code: `graph LR
    Source[Event Ingestion] --> Queue[Kafka Stream]
    Queue --> Worker[Worker Pool]
    Worker --> Aggregator[Aggregator]
    Aggregator --> Storage[(Data Lake / OLAP)]`,
  },
  {
    id: 'state-machine',
    label: 'State Machine',
    code: `stateDiagram-v2
    [*] --> Draft
    Draft --> InReview: Submit PR
    InReview --> Approved: CI & Review Pass
    InReview --> Rejected: Revision Needed
    Approved --> Production: Merge
    Production --> [*]`,
  },
];

export const FlowchartBlock: React.FC<FlowchartBlockProps> = ({
  content,
  isRenderMode = false,
  onChange,
}) => {
  const [mode, setMode] = useState<'visual' | 'code'>('visual');
  const [isStudioOpen, setIsStudioOpen] = useState(false);

  // In publication rendering mode: pure SVG with zero toolbars
  if (isRenderMode) {
    return <MermaidBlock chart={content} borderless readOnly />;
  }

  return (
    <div className="space-y-2">
      {/* Quick Presets & View Controls */}
      <div className="flex flex-wrap items-center justify-between gap-1.5 pb-1 opacity-80 hover:opacity-100 transition-opacity">
        <div className="flex items-center gap-1 flex-wrap">
          <span className="text-[10px] font-medium text-zinc-400 flex items-center gap-1">
            <Sparkles className="w-2.5 h-2.5 text-purple-500" /> Presets:
          </span>
          {PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => onChange(p.code)}
              className="text-[10px] px-1.5 py-0.5 rounded border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 hover:text-purple-600 font-medium transition"
            >
              {p.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setIsStudioOpen(true)}
            className="flex items-center gap-1 text-[10px] font-medium px-2 py-0.5 rounded bg-purple-50 dark:bg-purple-950/40 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-800 hover:bg-purple-100 transition"
          >
            <Edit3 className="w-2.5 h-2.5 text-purple-600" />
            <span>Studio</span>
          </button>

          <div className="flex items-center bg-zinc-100 dark:bg-zinc-800 p-0.5 rounded">
            <button
              type="button"
              onClick={() => setMode('visual')}
              className={`flex items-center gap-1 text-[10px] px-1.5 py-0.5 rounded transition ${
                mode === 'visual'
                  ? 'bg-white dark:bg-zinc-700 text-zinc-900 dark:text-zinc-100 font-medium shadow-2xs'
                  : 'text-zinc-500 hover:text-zinc-800'
              }`}
              title="Rendered Diagram"
            >
              <Eye className="w-2.5 h-2.5" />
              <span>Diagram</span>
            </button>
            <button
              type="button"
              onClick={() => setMode('code')}
              className={`flex items-center gap-1 text-[10px] px-1.5 py-0.5 rounded transition ${
                mode === 'code'
                  ? 'bg-white dark:bg-zinc-700 text-zinc-900 dark:text-zinc-100 font-medium shadow-2xs'
                  : 'text-zinc-500 hover:text-zinc-800'
              }`}
              title="Edit Mermaid Syntax"
            >
              <Code className="w-2.5 h-2.5" />
              <span>Code</span>
            </button>
          </div>
        </div>
      </div>

      {/* Visual Diagram Mode vs Code Mode */}
      {mode === 'visual' ? (
        <MermaidBlock chart={content} onSaveChart={onChange} borderless />
      ) : (
        <div className="rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-950 p-2">
          <textarea
            value={content}
            onChange={(e) => onChange(e.target.value)}
            rows={6}
            spellCheck={false}
            className="w-full bg-transparent font-mono text-xs text-zinc-100 focus:outline-none resize-y"
            placeholder="graph TD&#10;    Client --> Server"
          />
        </div>
      )}

      {isStudioOpen && (
        <MermaidModal
          isOpen={isStudioOpen}
          initialChart={content}
          onClose={() => setIsStudioOpen(false)}
          onSave={(newChart) => {
            onChange(newChart);
            setIsStudioOpen(false);
          }}
        />
      )}
    </div>
  );
};
