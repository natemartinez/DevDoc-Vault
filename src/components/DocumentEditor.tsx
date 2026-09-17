import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  Save,
  Eye,
  Edit3,
  Columns,
  Paperclip,
  CheckCircle2,
  FileCode,
  Shield,
  Layers,
  Sparkles,
  Loader2,
  AlertCircle,
  Download,
  X,
} from 'lucide-react';
import { MarkdownRenderer } from './MarkdownRenderer';
import { AttachmentUploader } from './AttachmentUploader';
import {
  extractFrontmatter,
  updateFrontmatterTitle,
} from '../lib/frontmatter';
import {
  type LifecycleStage,
  type DocumentWithParsedFrontmatter,
  type UpsertDocumentInput,
} from '@/types/vault';

interface DocumentEditorProps {
  document: DocumentWithParsedFrontmatter | null;
  projectId: string;
  onSave: (doc: UpsertDocumentInput) => Promise<void>;
  onCancel?: () => void;
}

export type SaveStatus = 'saved' | 'saving' | 'unsaved' | 'error';

export const DocumentEditor: React.FC<DocumentEditorProps> = ({
  document,
  projectId,
  onSave,
  onCancel,
}) => {
  const [title, setTitle] = useState(document?.title || '');
  const [stage, setStage] = useState<LifecycleStage>(document?.stage || 'architecture');
  const [archetype, setArchetype] = useState<string>(document?.archetype || 'adr');
  const [content, setContent] = useState(document?.content_md || '');
  const [viewMode, setViewMode] = useState<'split' | 'edit' | 'preview'>('split');
  const [sidebarMode, setSidebarMode] = useState<'assets' | null>(null);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('saved');
  const [lastSavedTime, setLastSavedTime] = useState<Date | null>(
    document?.updated_at ? new Date(document.updated_at) : null
  );

  // Reactively parse frontmatter from markdown content
  const parsedFrontmatterData = React.useMemo(() => {
    return extractFrontmatter(content);
  }, [content]);

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const saveTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const isSavingRef = useRef(false);
  const queuedSaveRef = useRef(false);

  // Keep a ref of the latest values to prevent stale closures in timers
  const stateRef = useRef({
    title,
    stage,
    archetype,
    content,
    projectId,
    docId: document?.id,
  });

  stateRef.current = {
    title,
    stage,
    archetype,
    content,
    projectId,
    docId: document?.id,
  };

  // Last persisted state to detect actual dirtiness
  const lastSavedRef = useRef({
    title: document?.title || '',
    stage: document?.stage || 'architecture',
    archetype: document?.archetype || 'adr',
    content: document?.content_md || '',
  });

  // Core save executor
  const performSave = useCallback(async () => {
    if (isSavingRef.current) {
      queuedSaveRef.current = true;
      return;
    }

    const { title: curTitle, stage: curStage, archetype: curArchetype, content: curContent, projectId: curProjId, docId } = stateRef.current;

    // Don't save if both title and content are empty
    if (!curTitle.trim() && !curContent.trim()) {
      setSaveStatus('saved');
      return;
    }

    isSavingRef.current = true;
    setSaveStatus('saving');

    try {
      await onSave({
        id: docId,
        project_id: curProjId,
        title: curTitle.trim() || 'Untitled Document',
        stage: curStage,
        archetype: curArchetype,
        content_md: curContent,
      });

      lastSavedRef.current = {
        title: curTitle,
        stage: curStage,
        archetype: curArchetype,
        content: curContent,
      };

      setLastSavedTime(new Date());
      setSaveStatus('saved');
    } catch (err) {
      console.error('Save failed:', err);
      setSaveStatus('error');
    } finally {
      isSavingRef.current = false;
      if (queuedSaveRef.current) {
        queuedSaveRef.current = false;
        performSave();
      }
    }
  }, [onSave]);

  // Schedule auto-save on modification
  const scheduleAutoSave = useCallback(() => {
    setSaveStatus('unsaved');
    if (saveTimeoutRef.current) {
      clearTimeout(saveTimeoutRef.current);
    }
    saveTimeoutRef.current = setTimeout(() => {
      performSave();
    }, 1200);
  }, [performSave]);

  // Clear debounce timer on unmount
  useEffect(() => {
    return () => {
      if (saveTimeoutRef.current) {
        clearTimeout(saveTimeoutRef.current);
      }
    };
  }, []);

  const handleTitleChange = (newTitle: string) => {
    setTitle(newTitle);
    const updatedContent = updateFrontmatterTitle(content, newTitle);
    if (updatedContent !== content) {
      setContent(updatedContent);
      stateRef.current.content = updatedContent;
    }
    scheduleAutoSave();
  };

  const handleContentChange = (newContent: string) => {
    setContent(newContent);
    scheduleAutoSave();
  };

  const handleManualSave = () => {
    if (saveTimeoutRef.current) {
      clearTimeout(saveTimeoutRef.current);
      saveTimeoutRef.current = null;
    }
    performSave();
  };

  /**
   * Exports and downloads the current document content as a .md file.
   */
  const handleDownload = () => {
    const rawTitle = title.trim() || document?.title || 'untitled-document';
    const sanitizedTitle =
      rawTitle
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '') || 'document';
    const filename = `${sanitizedTitle}.md`;

    const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = window.document.createElement('a');
    link.href = url;
    link.download = filename;
    window.document.body.appendChild(link);
    link.click();
    window.document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  /**
   * Inserts a markdown snippet at current cursor position (or replaces selection),
   * switches view mode to show the editor, and positions/selects the editable code.
   */
  const insertSnippet = (
    snippet: string,
    selectOffsetStart?: number,
    selectOffsetEnd?: number
  ) => {
    if (viewMode === 'preview') {
      setViewMode('split');
    }

    const textarea = textareaRef.current;
    if (!textarea) {
      setContent((prev) => {
        const separator = prev.endsWith('\n') ? '' : '\n\n';
        const updated = prev + separator + snippet;
        scheduleAutoSave();
        return updated;
      });
      return;
    }

    const start = textarea.selectionStart ?? content.length;
    const end = textarea.selectionEnd ?? content.length;
    const before = content.substring(0, start);
    const after = content.substring(end);

    const needsPrefixNewline = before.length > 0 && !before.endsWith('\n');
    const prefix = needsPrefixNewline ? '\n\n' : '';
    const needsSuffixNewline = after.length > 0 && !after.startsWith('\n');
    const suffix = needsSuffixNewline ? '\n\n' : '';

    const insertion = prefix + snippet + suffix;
    const updatedContent = before + insertion + after;
    setContent(updatedContent);
    scheduleAutoSave();

    // Focus and highlight the inserted editable area
    requestAnimationFrame(() => {
      textarea.focus();
      const insertBase = start + prefix.length;
      if (selectOffsetStart !== undefined && selectOffsetEnd !== undefined) {
        textarea.setSelectionRange(insertBase + selectOffsetStart, insertBase + selectOffsetEnd);
      } else {
        const targetPos = insertBase + snippet.length;
        textarea.setSelectionRange(targetPos, targetPos);
      }
    });
  };

  return (
    <div className="flex flex-col h-full bg-white dark:bg-zinc-950 rounded-xl border border-zinc-200 dark:border-zinc-800 overflow-hidden shadow-sm">
      {/* Top Controls Toolbar */}
      <div className="p-4 border-b border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-900/40 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-1 items-center gap-3 min-w-[280px]">
          <input
            type="text"
            value={title}
            onChange={(e) => handleTitleChange(e.target.value)}
            placeholder="Document title (e.g. ADR-002: Storage Redundancy)..."
            className="flex-1 font-semibold text-base text-zinc-900 dark:text-zinc-100 bg-transparent border-0 focus:ring-0 focus:outline-none placeholder:text-zinc-400"
          />

          {/* Visual Save Status Indicator */}
          <div className="flex items-center flex-shrink-0" id="doc-save-status-indicator">
            {saveStatus === 'saving' && (
              <div
                className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 text-blue-600 dark:text-blue-400 text-xs font-medium animate-pulse shadow-2xs"
                role="status"
                aria-label="Saving document"
              >
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>Saving...</span>
              </div>
            )}

            {saveStatus === 'saved' && (
              <div
                className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800/80 text-emerald-700 dark:text-emerald-300 text-xs font-medium shadow-2xs transition-all"
                role="status"
                aria-label="Document saved"
              >
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" />
                <span>Saved</span>
                {lastSavedTime && (
                  <span className="text-[10px] text-emerald-600/70 dark:text-emerald-400/70 font-mono hidden sm:inline">
                    {lastSavedTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                )}
              </div>
            )}

            {saveStatus === 'unsaved' && (
              <div
                className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800/80 text-amber-700 dark:text-amber-300 text-xs font-medium shadow-2xs transition-all"
                role="status"
                aria-label="Unsaved changes pending auto-save"
              >
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-amber-500"></span>
                </span>
                <span>Unsaved changes</span>
              </div>
            )}

            {saveStatus === 'error' && (
              <div
                className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-medium shadow-2xs transition-all"
                role="status"
                aria-label="Save failed"
              >
                <AlertCircle className="w-3.5 h-3.5 text-rose-500" />
                <span>Save failed</span>
              </div>
            )}
          </div>
        </div>

        <div className="flex items-center gap-2">
          {/* View Mode Segmented Switch */}
          <div className="flex items-center bg-zinc-200/70 dark:bg-zinc-800 p-0.5 rounded-lg text-xs">
            <button
              type="button"
              onClick={() => setViewMode('edit')}
              className={`p-1.5 rounded-md transition ${
                viewMode === 'edit'
                  ? 'bg-white dark:bg-zinc-900 text-indigo-600 dark:text-indigo-400 shadow-xs'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900'
              }`}
              title="Editor only"
            >
              <Edit3 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('split')}
              className={`p-1.5 rounded-md transition ${
                viewMode === 'split'
                  ? 'bg-white dark:bg-zinc-900 text-indigo-600 dark:text-indigo-400 shadow-xs'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900'
              }`}
              title="Split pane view"
            >
              <Columns className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('preview')}
              className={`p-1.5 rounded-md transition ${
                viewMode === 'preview'
                  ? 'bg-white dark:bg-zinc-900 text-indigo-600 dark:text-indigo-400 shadow-xs'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900'
              }`}
              title="Preview only"
            >
              <Eye className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Attachments Drawer Toggle */}
          <button
            type="button"
            onClick={() => setSidebarMode(sidebarMode === 'assets' ? null : 'assets')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium transition ${
              sidebarMode === 'assets'
                ? 'bg-indigo-50 dark:bg-indigo-950/40 border-indigo-300 dark:border-indigo-700 text-indigo-600 dark:text-indigo-400 font-semibold shadow-2xs'
                : 'border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800'
            }`}
            title="Toggle Asset manager"
            id="doc-assets-toolbar-btn"
          >
            <Paperclip className="w-3.5 h-3.5" />
            <span>Assets ({document?.attachments?.length || 0})</span>
          </button>

          {/* Download / Export Markdown Button */}
          <button
            type="button"
            onClick={handleDownload}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800 active:bg-zinc-100 text-xs font-medium shadow-2xs transition"
            title="Download current document as .md file"
            id="download-doc-btn"
          >
            <Download className="w-3.5 h-3.5 text-zinc-600 dark:text-zinc-400" />
            <span>Download</span>
          </button>

          {/* Save Button */}
          <button
            type="button"
            onClick={handleManualSave}
            disabled={saveStatus === 'saving'}
            className="flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 text-white text-xs font-medium shadow-xs transition disabled:opacity-50"
          >
            {saveStatus === 'saving' ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : saveStatus === 'saved' ? (
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-300" />
            ) : (
              <Save className="w-3.5 h-3.5" />
            )}
            <span>{saveStatus === 'saving' ? 'Saving...' : saveStatus === 'saved' ? 'Saved' : 'Save'}</span>
          </button>
        </div>
      </div>

      {/* Snippet Insert Quickbar (Available when editing) */}
      {viewMode !== 'preview' && (
        <div className="px-4 py-2 border-b border-zinc-100 dark:border-zinc-800/60 bg-zinc-50/40 dark:bg-zinc-900/20 flex items-center gap-2 overflow-x-auto text-[11px]">
          <span className="text-zinc-400 font-medium">Insert:</span>
          <button
            type="button"
            onClick={() => {
              const snippet = '```mermaid\ngraph TD\n    A[Client Request] --> B[API Gateway]\n    B --> C[(SQLite DB)]\n```';
              // Select graph body: "    A[Client Request] --> B[API Gateway]\n    B --> C[(SQLite DB)]"
              insertSnippet(snippet, 20, 89);
            }}
            className="flex items-center gap-1 px-2 py-0.5 rounded bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-700 text-zinc-700 dark:text-zinc-300 transition"
            title="Insert editable Mermaid architecture diagram at cursor"
          >
            <Layers className="w-3 h-3 text-purple-500" />
            <span>Mermaid Diagram</span>
          </button>

          <button
            type="button"
            onClick={() => {
              const snippet = '```env\n# Environment Configuration\nDATABASE_URL=sqlite:///data/vault.db\nSECRET_KEY=super_secret_token_123\n```';
              // Select the env variables to edit
              insertSnippet(snippet, 35, 98);
            }}
            className="flex items-center gap-1 px-2 py-0.5 rounded bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-700 text-zinc-700 dark:text-zinc-300 transition"
            title="Insert editable masked .env secrets block at cursor"
          >
            <Shield className="w-3 h-3 text-amber-500" />
            <span>Masked .env</span>
          </button>

          <button
            type="button"
            onClick={() => {
              const snippet = '- [ ] Step 1: Pre-flight database migration check\n- [ ] Step 2: Warm cache and health probe';
              insertSnippet(snippet, 6, 49);
            }}
            className="flex items-center gap-1 px-2 py-0.5 rounded bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-700 text-zinc-700 dark:text-zinc-300 transition"
            title="Insert editable interactive checklist at cursor"
          >
            <CheckCircle2 className="w-3 h-3 text-emerald-500" />
            <span>Interactive Checklist</span>
          </button>

          <button
            type="button"
            onClick={() => {
              const snippet = '---\ntitle: ' + (title || 'New Document') + '\nstatus: in_review\ntags: [core, v1]\nversion: "1.0.0"\n---';
              insertSnippet(snippet, 0, snippet.length);
            }}
            className="flex items-center gap-1 px-2 py-0.5 rounded bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-700 text-zinc-700 dark:text-zinc-300 transition"
            title="Insert editable YAML frontmatter metadata at cursor"
          >
            <FileCode className="w-3 h-3 text-blue-500" />
            <span>Frontmatter Header</span>
          </button>

          <span className="text-[10px] text-zinc-400 dark:text-zinc-500 pl-1 border-l border-zinc-200 dark:border-zinc-800 hidden sm:inline">
            Inserts at cursor & editable in real-time
          </span>
        </div>
      )}

      {/* Main Workspace Body */}
      <div className="flex-1 flex overflow-hidden">
        {/* Editor Pane */}
        {(viewMode === 'split' || viewMode === 'edit') && (
          <div
            className={`flex-1 flex flex-col ${
              viewMode === 'split' ? 'border-r border-zinc-200 dark:border-zinc-800' : ''
            }`}
          >
            <textarea
              ref={textareaRef}
              value={content}
              onChange={(e) => handleContentChange(e.target.value)}
              placeholder="Write software documentation in Markdown...
- Use ```mermaid for reactive diagrams
- Use ```env for masked secrets
- Use - [ ] for deployment checklists"
              className="flex-1 w-full p-4 font-mono text-xs leading-relaxed text-zinc-800 dark:text-zinc-200 bg-transparent resize-none focus:outline-none placeholder:text-zinc-400"
            />
          </div>
        )}

        {/* Live Preview Pane */}
        {(viewMode === 'split' || viewMode === 'preview') && (
          <div className="flex-1 overflow-y-auto p-6 bg-zinc-50/40 dark:bg-zinc-950">
            <div className="mb-4 pb-3 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between">
              <div>
                <h1 className="text-xl font-bold text-zinc-900 dark:text-white">
                  {title || 'Untitled Document'}
                </h1>
              </div>
            </div>

            <MarkdownRenderer content={content} onContentChange={handleContentChange} />
          </div>
        )}

        {/* Vault Asset Drawer */}
        {sidebarMode === 'assets' && (
          <aside
            className="w-80 md:w-88 border-l border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 flex flex-col flex-shrink-0 z-10"
            id="document-editor-sidebar"
          >
            {/* Header */}
            <div className="flex items-center justify-between px-4 py-3 border-b border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-900/50">
              <div className="flex items-center gap-2">
                <Paperclip className="w-3.5 h-3.5 text-indigo-500" />
                <span className="font-semibold text-xs text-zinc-900 dark:text-zinc-100 uppercase tracking-wider">
                  Vault Assets ({document?.attachments?.length || 0})
                </span>
              </div>

              <button
                type="button"
                onClick={() => setSidebarMode(null)}
                className="p-1 rounded text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 hover:bg-zinc-200/60 dark:hover:bg-zinc-800 transition"
                title="Close drawer"
                aria-label="Close drawer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Content */}
            <div className="flex-1 overflow-y-auto p-4">
              <AttachmentUploader
                documentId={document?.id}
                attachments={document?.attachments}
                onInsertMarkdown={(tag) => insertSnippet(tag)}
              />
            </div>
          </aside>
        )}
      </div>
    </div>
  );
};
