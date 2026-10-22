import React, { useState } from 'react';
import { MermaidBlock } from '../MermaidBlock';
import { MermaidModal } from '../MermaidModal';
import { FlowPointDescriptions } from '../FlowPointDescriptions';
import { Sparkles, Workflow } from 'lucide-react';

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
          <span className="text-[0.625rem] font-medium text-zinc-400 flex items-center gap-1">
            <Sparkles className="w-2.5 h-2.5 text-purple-500" /> Presets:
          </span>
          {PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => onChange(p.code)}
              className="text-[0.625rem] px-1.5 py-0.5 rounded border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 hover:text-purple-600 font-medium transition"
            >
              {p.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setIsStudioOpen(true)}
            className="flex items-center gap-1 text-[0.625rem] font-medium px-2 py-0.5 rounded bg-purple-50 dark:bg-purple-950/40 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-800 hover:bg-purple-100 transition"
          >
            <Workflow className="w-2.5 h-2.5 text-purple-600" />
            <span>Build</span>
          </button>
        </div>
      </div>

      <MermaidBlock chart={content} onSaveChart={onChange} borderless />

      <FlowPointDescriptions chart={content} onChange={onChange} />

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
