import React, { useState } from 'react';
import { MermaidBlock } from '../MermaidBlock';
import { MermaidModal } from '../MermaidModal';
import { Code, Eye, Sparkles, Edit3 } from 'lucide-react';

interface SequenceDiagramBlockProps {
  content: string;
  isRenderMode?: boolean;
  onChange: (newContent: string) => void;
}

const PRESETS = [
  {
    id: 'auth-flow',
    label: 'JWT Auth Flow',
    code: `sequenceDiagram
    autonumber
    actor Client as Client / SPA
    participant Auth as Auth Server
    participant DB as SQLite WAL
    Client->>Auth: POST /api/auth/login (Credentials)
    Auth->>DB: Verify Argon2 Hash
    DB-->>Auth: User Record OK
    Auth-->>Client: 200 OK (JWT Access Token)`,
  },
  {
    id: 'api-transaction',
    label: 'API Transaction',
    code: `sequenceDiagram
    autonumber
    actor User
    participant Gateway as API Gateway
    participant Core as Core Service
    participant DB as SQLite WAL
    User->>Gateway: POST /documents
    Gateway->>Core: Validate & Sanitize
    Core->>DB: BEGIN -> Write WAL -> COMMIT
    DB-->>Core: Success (Row ID)
    Core-->>Gateway: 201 Created
    Gateway-->>User: JSON Result`,
  },
  {
    id: 'webhook',
    label: 'Async Webhook',
    code: `sequenceDiagram
    autonumber
    participant Ext as Third-Party Service
    participant Hook as Webhook Ingest
    participant Queue as Event Queue
    participant Worker as Background Worker
    participant DB as SQLite DB
    Ext->>Hook: POST /webhook (Event Payload)
    Hook->>Hook: Verify HMAC Signature
    Hook->>Queue: Enqueue Task
    Hook-->>Ext: 200 OK Accepted
    Queue->>Worker: Dispatch Event
    Worker->>DB: Update State Transactionally`,
  },
];

export const SequenceDiagramBlock: React.FC<SequenceDiagramBlockProps> = ({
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
      {/* Quick Presets & Controls */}
      <div className="flex flex-wrap items-center justify-between gap-1.5 pb-1 opacity-80 hover:opacity-100 transition-opacity">
        <div className="flex items-center gap-1 flex-wrap">
          <span className="text-[0.625rem] font-medium text-zinc-400 flex items-center gap-1">
            <Sparkles className="w-2.5 h-2.5 text-sky-500" /> Presets:
          </span>
          {PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => onChange(p.code)}
              className="text-[0.625rem] px-1.5 py-0.5 rounded border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 hover:text-sky-600 font-medium transition"
            >
              {p.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setIsStudioOpen(true)}
            className="flex items-center gap-1 text-[0.625rem] font-medium px-2 py-0.5 rounded bg-sky-50 dark:bg-sky-950/40 text-sky-700 dark:text-sky-300 border border-sky-200 dark:border-sky-800 hover:bg-sky-100 transition"
          >
            <Edit3 className="w-2.5 h-2.5 text-sky-600" />
            <span>Studio</span>
          </button>

          <div className="flex items-center bg-zinc-100 dark:bg-zinc-800 p-0.5 rounded">
            <button
              type="button"
              onClick={() => setMode('visual')}
              className={`flex items-center gap-1 text-[0.625rem] px-1.5 py-0.5 rounded transition ${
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
              className={`flex items-center gap-1 text-[0.625rem] px-1.5 py-0.5 rounded transition ${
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
            rows={7}
            spellCheck={false}
            className="w-full bg-transparent font-mono text-xs text-zinc-100 focus:outline-none resize-y"
            placeholder="sequenceDiagram&#10;    autonumber&#10;    Client->>Server: Request"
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
