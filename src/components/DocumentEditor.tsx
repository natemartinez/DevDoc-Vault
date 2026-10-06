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
  WrapText,
} from 'lucide-react';
import { MarkdownRenderer } from './MarkdownRenderer';
import { AttachmentUploader } from './AttachmentUploader';
import { SnippetCarousel } from './SnippetCarousel';
import { MermaidModal } from './MermaidModal';
import {
  extractFrontmatter,
  updateFrontmatterTitle,
} from '../lib/frontmatter';
import {
  type LifecycleStage,
  type DocumentWithParsedFrontmatter,
  type UpsertDocumentInput,
  type Folder,
  LIFECYCLE_STAGE_CONFIG,
} from '@/types/vault';
import { ALL_TEMPLATES, type StandingOutTemplate } from '../lib/templates';
import { QuickCommandsBox, type QuickCommand } from './QuickCommandsBox';

interface DocumentEditorProps {
  document: DocumentWithParsedFrontmatter | null;
  projectId: string;
  folders?: Folder[];
  initialFolderId?: string | null;
  initialTemplate?: StandingOutTemplate | null;
  initialStage?: LifecycleStage;
  onSave: (doc: UpsertDocumentInput) => Promise<void>;
  onCancel?: () => void;
}

export type SaveStatus = 'saved' | 'saving' | 'unsaved' | 'error';

export const DocumentEditor: React.FC<DocumentEditorProps> = ({
  document,
  projectId,
  folders = [],
  initialFolderId,
  initialTemplate,
  initialStage,
  onSave,
  onCancel,
}) => {
  const resolvedInitialStage: LifecycleStage =
    document?.stage || initialTemplate?.stage || initialStage || 'architecture';
  const defaultArchetype =
    LIFECYCLE_STAGE_CONFIG[resolvedInitialStage]?.defaultArchetypes[0] || 'adr';

  const [title, setTitle] = useState(
    document?.title || initialTemplate?.defaultDocTitle || ''
  );
  const [stage, setStage] = useState<LifecycleStage>(resolvedInitialStage);
  const [archetype, setArchetype] = useState<string>(
    document?.archetype || initialTemplate?.archetype || defaultArchetype
  );
  const [folderId, setFolderId] = useState<string | null>(
    document?.folder_id !== undefined ? document.folder_id : (initialFolderId ?? null)
  );
  const [content, setContent] = useState(
    document?.content_md || initialTemplate?.scaffoldMd || ''
  );
  const [viewMode, setViewMode] = useState<'split' | 'edit' | 'preview'>('split');
  const [sidebarMode, setSidebarMode] = useState<'assets' | null>(null);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>(
    initialTemplate ? 'unsaved' : 'saved'
  );
  const [lastSavedTime, setLastSavedTime] = useState<Date | null>(
    document?.updated_at ? new Date(document.updated_at) : null
  );
  const [isMermaidStudioOpen, setIsMermaidStudioOpen] = useState(false);
  const [showTemplatePicker, setShowTemplatePicker] = useState<boolean>(
    !document && !initialTemplate
  );
  const [wordWrap, setWordWrap] = useState(false);

  // Auto-adapt to single-pane view on mobile screens (< 768px)
  useEffect(() => {
    if (typeof window !== 'undefined' && window.innerWidth < 768) {
      setViewMode('edit');
    }
  }, []);

  const handleApplyMermaidFromStudio = (newChart: string) => {
    const snippet = '```mermaid\n' + newChart.trim() + '\n```';
    insertSnippet(snippet);
    setIsMermaidStudioOpen(false);
  };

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
    folderId,
    content,
    projectId,
    docId: document?.id,
  });

  stateRef.current = {
    title,
    stage,
    archetype,
    folderId,
    content,
    projectId,
    docId: document?.id,
  };

  // Last persisted state to detect actual dirtiness
  const lastSavedRef = useRef({
    title: document?.title || initialTemplate?.defaultDocTitle || '',
    stage: resolvedInitialStage,
    archetype: document?.archetype || initialTemplate?.archetype || defaultArchetype,
    folderId: document?.folder_id !== undefined ? document.folder_id : (initialFolderId ?? null),
    content: document?.content_md || initialTemplate?.scaffoldMd || '',
  });

  // Core save executor
  const performSave = useCallback(async () => {
    if (isSavingRef.current) {
      queuedSaveRef.current = true;
      return;
    }

    const {
      title: curTitle,
      stage: curStage,
      archetype: curArchetype,
      folderId: curFolderId,
      content: curContent,
      projectId: curProjId,
      docId,
    } = stateRef.current;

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
        folder_id: curFolderId,
        title: curTitle.trim() || 'Untitled Document',
        stage: curStage,
        archetype: curArchetype,
        content_md: curContent,
      });

      lastSavedRef.current = {
        title: curTitle,
        stage: curStage,
        archetype: curArchetype,
        folderId: curFolderId,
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

  const handleApplyTemplate = (tmpl: StandingOutTemplate) => {
    setTitle(tmpl.defaultDocTitle);
    setStage(tmpl.stage);
    setArchetype(tmpl.archetype);
    setContent(tmpl.scaffoldMd);
    stateRef.current.title = tmpl.defaultDocTitle;
    stateRef.current.stage = tmpl.stage;
    stateRef.current.archetype = tmpl.archetype;
    stateRef.current.content = tmpl.scaffoldMd;
    setShowTemplatePicker(false);
    scheduleAutoSave();
    setTimeout(() => {
      textareaRef.current?.focus();
    }, 50);
  };

  /**
   * Dismisses the template picker overlay and focuses the markdown textarea
   * so the user can write custom documentation from scratch.
   */
  const handleCloseTemplatePicker = useCallback(() => {
    setShowTemplatePicker(false);
    setTimeout(() => {
      textareaRef.current?.focus();
    }, 50);
  }, []);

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
   * Inserts a markdown snippet at current cursor position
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

  /**
   * Handles one-click markdown quick commands from the bottom toolbar box.
   * Wraps selected text when available; otherwise inserts placeholder snippet.
   */
  const handleApplyQuickCommand = (cmd: QuickCommand) => {
    if (viewMode === 'preview') {
      setViewMode('split');
    }

    const textarea = textareaRef.current;
    if (!textarea) {
      if (cmd.snippet) {
        insertSnippet(cmd.snippet);
      } else if (cmd.prefix !== undefined) {
        const text = (cmd.prefix || '') + (cmd.placeholder || '') + (cmd.suffix || '');
        insertSnippet(text);
      }
      return;
    }

    const start = textarea.selectionStart ?? content.length;
    const end = textarea.selectionEnd ?? content.length;
    const hasSelection = start !== end;
    const selectedText = content.substring(start, end);

    if (cmd.snippet) {
      insertSnippet(cmd.snippet);
    } else if (cmd.prefix !== undefined) {
      const prefix = cmd.prefix || '';
      const suffix = cmd.suffix || '';
      const textToWrap = hasSelection ? selectedText : (cmd.placeholder || '');
      const wrapped = prefix + textToWrap + suffix;

      const before = content.substring(0, start);
      const after = content.substring(end);
      const updatedContent = before + wrapped + after;

      setContent(updatedContent);
      scheduleAutoSave();

      requestAnimationFrame(() => {
        textarea.focus();
        if (hasSelection) {
          const newStart = start + prefix.length;
          const newEnd = newStart + textToWrap.length;
          textarea.setSelectionRange(newStart, newEnd);
        } else {
          const selectStart = start + prefix.length;
          const selectEnd = selectStart + textToWrap.length;
          textarea.setSelectionRange(selectStart, selectEnd);
        }
      });
    }
  };

  return (
    <div className="flex flex-col h-full bg-white dark:bg-zinc-950 rounded-xl border border-zinc-200 dark:border-zinc-800 overflow-hidden shadow-xs">
      {/* Top Controls Toolbar */}
      <div className="p-2.5 sm:p-4 border-b border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-900/40 flex flex-wrap items-center justify-between gap-2 sm:gap-3">
        <div className="flex flex-1 items-center gap-2 sm:gap-3 min-w-[200px]">
          {/* Stage Selector */}
          <select
            value={stage}
            onChange={(e) => {
              const newStage = e.target.value as LifecycleStage;
              setStage(newStage);
              stateRef.current.stage = newStage;
              const allowedArchetypes = LIFECYCLE_STAGE_CONFIG[newStage]?.defaultArchetypes || [];
              if (!allowedArchetypes.includes(archetype as any)) {
                const nextArch = allowedArchetypes[0] || 'adr';
                setArchetype(nextArch);
                stateRef.current.archetype = nextArch;
              }
              scheduleAutoSave();
            }}
            className="text-xs font-semibold px-2.5 py-1 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-800 dark:text-zinc-200 focus:outline-none focus:ring-1 focus:ring-indigo-500 capitalize shadow-2xs"
            title="Lifecycle Stage"
          >
            <option value="architecture">Architecture</option>
            <option value="development">Development</option>
            <option value="testing">Testing</option>
            <option value="deployment">Deployment</option>
            <option value="operations">Operations</option>
            <option value="backlog">Backlog</option>
            <option value="notes">Notes</option>
          </select>

          {/* Archetype Selector */}
          <select
            value={archetype}
            onChange={(e) => {
              const newArch = e.target.value;
              setArchetype(newArch);
              stateRef.current.archetype = newArch;
              scheduleAutoSave();
            }}
            className="text-xs font-medium px-2 py-1 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 focus:outline-none focus:ring-1 focus:ring-indigo-500 capitalize shadow-2xs max-w-[140px] truncate"
            title="Document Archetype"
          >
            {(LIFECYCLE_STAGE_CONFIG[stage]?.defaultArchetypes || [archetype]).map((arch) => (
              <option key={arch} value={arch}>
                {arch.replace(/_/g, ' ')}
              </option>
            ))}
          </select>

          {/* Folder Selector */}
          {folders && folders.length > 0 && (
            <select
              value={folderId || ''}
              onChange={(e) => {
                const newFolder = e.target.value ? e.target.value : null;
                setFolderId(newFolder);
                stateRef.current.folderId = newFolder;
                scheduleAutoSave();
              }}
              className="text-xs font-medium px-2.5 py-1 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-800 dark:text-zinc-200 focus:outline-none focus:ring-1 focus:ring-indigo-500 shadow-2xs max-w-[150px] truncate"
              title="Organize into Folder"
            >
              <option value="">📁 Root / Unfiled</option>
              {folders.map((f) => (
                <option key={f.id} value={f.id}>
                  📁 {f.name}
                </option>
              ))}
            </select>
          )}

          {/* Title Input */}
          <input
            type="text"
            value={title}
            onChange={(e) => handleTitleChange(e.target.value)}
            placeholder="Document title..."
            className="flex-1 font-semibold text-sm sm:text-base text-zinc-900 dark:text-zinc-100 bg-transparent border-0 focus:ring-0 focus:outline-none placeholder:text-zinc-400"
          />

          {/* Visual Save Status Indicator */}
          <div className="flex items-center flex-shrink-0" id="doc-save-status-indicator">
            {saveStatus === 'saving' && (
              <div
                className="flex items-center gap-1.5 px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-full bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 text-blue-600 dark:text-blue-400 text-[11px] sm:text-xs font-medium animate-pulse shadow-2xs"
                role="status"
                aria-label="Saving document"
              >
                <Loader2 className="w-3 h-3 sm:w-3.5 sm:h-3.5 animate-spin" />
                <span className="hidden xs:inline">Saving...</span>
              </div>
            )}

            {saveStatus === 'saved' && (
              <div
                className="flex items-center gap-1.5 px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800/80 text-emerald-700 dark:text-emerald-300 text-[11px] sm:text-xs font-medium shadow-2xs transition-all"
                role="status"
                aria-label="Document saved"
              >
                <CheckCircle2 className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-emerald-500" />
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
                className="flex items-center gap-1.5 px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-full bg-amber-50 dark:bg-amber-950/60 border border-amber-200 dark:border-amber-800/80 text-amber-700 dark:text-amber-300 text-[11px] sm:text-xs font-medium shadow-2xs transition-all"
                role="status"
                aria-label="Unsaved changes pending auto-save"
              >
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75"></span>
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-amber-500"></span>
                </span>
                <span className="hidden xs:inline">Unsaved</span>
              </div>
            )}

            {saveStatus === 'error' && (
              <div
                className="flex items-center gap-1.5 px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-full bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-[11px] sm:text-xs font-medium shadow-2xs transition-all"
                role="status"
                aria-label="Save failed"
              >
                <AlertCircle className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-rose-500" />
                <span>Failed</span>
              </div>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
          {/* Smart Templates Button */}
          <button
            type="button"
            onClick={() => setShowTemplatePicker((prev) => !prev)}
            className={`flex items-center gap-1.5 px-2.5 py-1 sm:px-3 sm:py-1.5 rounded-lg border text-xs font-medium transition ${
              showTemplatePicker
                ? 'bg-indigo-50 dark:bg-indigo-950/40 border-indigo-300 dark:border-indigo-700 text-indigo-600 dark:text-indigo-400 font-semibold shadow-2xs'
                : 'border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800'
            }`}
            title="Choose a standing-out engineering template"
            id="doc-templates-toolbar-btn"
          >
            <Sparkles className="w-3.5 h-3.5 text-indigo-500" />
            <span className="hidden sm:inline">Templates</span>
          </button>

          {/* View Mode Segmented Switch */}
          <div className="flex items-center bg-zinc-200/70 dark:bg-zinc-800 p-0.5 rounded-lg text-xs">
            <button
              type="button"
              onClick={() => setViewMode('edit')}
              className={`flex items-center gap-1 px-2 py-1 rounded-md transition ${
                viewMode === 'edit'
                  ? 'bg-white dark:bg-zinc-900 text-indigo-600 dark:text-indigo-400 shadow-xs font-medium'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900'
              }`}
              title="Editor only"
            >
              <Edit3 className="w-3.5 h-3.5" />
              <span className="text-[11px] sm:hidden">Edit</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('split')}
              className={`hidden md:flex items-center gap-1 px-2 py-1 rounded-md transition ${
                viewMode === 'split'
                  ? 'bg-white dark:bg-zinc-900 text-indigo-600 dark:text-indigo-400 shadow-xs font-medium'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900'
              }`}
              title="Split pane view"
            >
              <Columns className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('preview')}
              className={`flex items-center gap-1 px-2 py-1 rounded-md transition ${
                viewMode === 'preview'
                  ? 'bg-white dark:bg-zinc-900 text-indigo-600 dark:text-indigo-400 shadow-xs font-medium'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900'
              }`}
              title="Preview only"
            >
              <Eye className="w-3.5 h-3.5" />
              <span className="text-[11px] sm:hidden">Preview</span>
            </button>
          </div>
          {/* Word Wrap / Horizontal Scroll Toggle Button */}
          {viewMode !== 'preview' && (
            <button
              type="button"
              onClick={() => setWordWrap((prev) => !prev)}
              className={`flex items-center gap-1.5 px-2.5 py-1 sm:px-3 sm:py-1.5 rounded-lg border text-xs font-medium transition ${
                wordWrap
                  ? 'bg-indigo-50 dark:bg-indigo-950/40 border-indigo-300 dark:border-indigo-700 text-indigo-600 dark:text-indigo-400 font-semibold shadow-2xs'
                  : 'border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800'
              }`}
              title={
                wordWrap
                  ? 'Word Wrap: ON (Click to enable left-right horizontal scrollbar)'
                  : 'Word Wrap: OFF (Left-right horizontal scrollbar active)'
              }
              id="doc-word-wrap-toggle-btn"
            >
              <WrapText className="w-3.5 h-3.5 text-zinc-500 dark:text-zinc-400" />
              <span className="hidden sm:inline">{wordWrap ? 'Wrap: On' : 'Wrap: Off (↔)'}</span>
            </button>
          )}

          {/* Attachments Drawer Toggle */}
          <button
            type="button"
            onClick={() => setSidebarMode(sidebarMode === 'assets' ? null : 'assets')}
            className={`flex items-center gap-1.5 px-2.5 py-1 sm:px-3 sm:py-1.5 rounded-lg border text-xs font-medium transition ${
              sidebarMode === 'assets'
                ? 'bg-indigo-50 dark:bg-indigo-950/40 border-indigo-300 dark:border-indigo-700 text-indigo-600 dark:text-indigo-400 font-semibold shadow-2xs'
                : 'border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800'
            }`}
            title="Toggle Asset manager"
            id="doc-assets-toolbar-btn"
          >
            <Paperclip className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Assets</span>
            <span className="font-mono text-[10px]">({document?.attachments?.length || 0})</span>
          </button>

          {/* Download / Export Markdown Button */}
          <button
            type="button"
            onClick={handleDownload}
            className="flex items-center gap-1.5 px-2.5 py-1 sm:px-3 sm:py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800 active:bg-zinc-100 text-xs font-medium shadow-2xs transition"
            title="Download current document as .md file"
            id="download-doc-btn"
          >
            <Download className="w-3.5 h-3.5 text-zinc-600 dark:text-zinc-400" />
            <span className="hidden sm:inline">Download</span>
          </button>

          {/* Save Button */}
          <button
            type="button"
            onClick={handleManualSave}
            disabled={saveStatus === 'saving'}
            className="flex items-center gap-1.5 px-3 py-1 sm:px-4 sm:py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 text-white text-xs font-medium shadow-xs transition disabled:opacity-50"
          >
            {saveStatus === 'saving' ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : saveStatus === 'saved' ? (
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-300" />
            ) : (
              <Save className="w-3.5 h-3.5" />
            )}
            <span>{saveStatus === 'saving' ? 'Saving' : saveStatus === 'saved' ? 'Saved' : 'Save'}</span>
          </button>
        </div>
      </div>

      {/* Snippet Insert Carousel (Available when editing) */}
      {viewMode !== 'preview' && (
        <SnippetCarousel
          onInsertSnippet={insertSnippet}
          onOpenMermaidStudio={() => setIsMermaidStudioOpen(true)}
          documentTitle={title}
        />
      )}

      {/* Main Workspace Body */}
      <div className="flex-1 flex overflow-hidden">
        {/* Editor Pane */}
        {(viewMode === 'split' || viewMode === 'edit') && (
          <div
            className={`flex-1 min-w-0 flex flex-col relative ${
              viewMode === 'split' ? 'border-r border-zinc-200 dark:border-zinc-800' : ''
            }`}
          >
            {/* Template Picker Overlay / Hero when empty or toggled */}
            {showTemplatePicker ? (
              <div className="flex-1 overflow-y-auto p-4 sm:p-6 bg-zinc-50/80 dark:bg-zinc-900/60 space-y-4">
                <div className="flex items-center justify-between pb-3 border-b border-zinc-200 dark:border-zinc-800">
                  <div>
                    <h3 className="text-sm font-bold text-zinc-900 dark:text-white flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-indigo-600" />
                      <span>Scaffold with a "Standing Out" Engineering Template</span>
                    </h3>
                    <p className="text-xs text-zinc-500 dark:text-zinc-400">
                      Select a proven template designed to highlight architecture, trade-offs, and failure recovery.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleCloseTemplatePicker}
                    className="text-xs text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200 p-1.5 rounded-lg hover:bg-zinc-200/60 dark:hover:bg-zinc-800 transition flex items-center gap-1"
                    title="Close templates and write custom documentation"
                    id="close-template-picker-btn"
                  >
                    <X className="w-3.5 h-3.5" />
                    <span>Close</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 gap-3">
                  {ALL_TEMPLATES.map((tmpl) => (
                    <div
                      key={tmpl.id}
                      className="p-4 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 hover:border-indigo-400 dark:hover:border-indigo-600 transition shadow-2xs space-y-2 flex flex-col justify-between"
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <h4 className="text-xs font-bold text-zinc-900 dark:text-white">
                            {tmpl.title}
                          </h4>
                          <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 border border-indigo-200/50 dark:border-indigo-800/50 uppercase">
                            {tmpl.stage}
                          </span>
                        </div>
                        <p className="text-xs text-zinc-600 dark:text-zinc-400 mt-1">
                          {tmpl.shortDesc}
                        </p>
                        <p className="text-[11px] text-zinc-500 dark:text-zinc-400 italic mt-1">
                          💡 <strong>Interviewer insight:</strong> {tmpl.interviewerInsight}
                        </p>
                      </div>

                      <div className="pt-3 border-t border-zinc-100 dark:border-zinc-800 flex items-center justify-between">
                        <button
                          type="button"
                          onClick={() => handleApplyTemplate(tmpl)}
                          className="px-3.5 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium transition flex items-center gap-1.5"
                        >
                          <Sparkles className="w-3 h-3" />
                          <span>Apply Template</span>
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="pt-2 text-center">
                  <button
                    type="button"
                    onClick={handleCloseTemplatePicker}
                    className="text-xs text-zinc-500 hover:text-indigo-600 dark:text-zinc-400 dark:hover:text-indigo-400 underline font-medium cursor-pointer transition"
                    id="write-from-scratch-btn"
                  >
                    Or write custom documentation from scratch →
                  </button>
                </div>
              </div>
            ) : (
              <>
                <textarea
                  ref={textareaRef}
                  value={content}
                  onChange={(e) => handleContentChange(e.target.value)}
                  placeholder="Write software documentation in Markdown...
- Use ```mermaid for reactive diagrams
- Use ```env for masked secrets
- Use - [ ] for deployment checklists"
                  wrap={wordWrap ? 'soft' : 'off'}
                  spellCheck={false}
                  className={`flex-1 w-full p-3 sm:p-4 font-mono text-base md:text-xs leading-relaxed text-zinc-800 dark:text-zinc-200 bg-transparent resize-none focus:outline-none placeholder:text-zinc-400 overflow-x-auto overflow-y-auto editor-scrollbar ${
                    wordWrap ? 'whitespace-pre-wrap' : 'whitespace-pre'
                  }`}
                />

                {/* Quick Commands Box docked at bottom */}
                <QuickCommandsBox onApplyCommand={handleApplyQuickCommand} />
              </>
            )}
          </div>
        )}

        {/* Live Preview Pane */}
        {(viewMode === 'split' || viewMode === 'preview') && (
          <div className="flex-1 min-w-0 overflow-x-auto overflow-y-auto p-4 sm:p-6 bg-zinc-50/40 dark:bg-zinc-950 editor-scrollbar">
            <div className="mb-4 pb-3 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between">
              <div>
                <h1 className="text-lg sm:text-xl font-bold text-zinc-900 dark:text-white">
                  {title || 'Untitled Document'}
                </h1>
              </div>
            </div>

            <MarkdownRenderer content={content} onContentChange={handleContentChange} />
          </div>
        )}

        {/* Vault Asset Drawer */}
        {sidebarMode === 'assets' && (
          <>
            {/* Mobile backdrop */}
            <div
              className="fixed inset-0 bg-black/50 z-30 sm:hidden"
              onClick={() => setSidebarMode(null)}
            />
            <aside
              className="fixed inset-y-0 right-0 max-w-full sm:relative sm:inset-auto w-full sm:w-80 md:w-88 border-l border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 flex flex-col flex-shrink-0 z-40 sm:z-10 shadow-2xl sm:shadow-none"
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
                  className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 hover:bg-zinc-200/60 dark:hover:bg-zinc-800 transition"
                  title="Close drawer"
                  aria-label="Close drawer"
                >
                  <X className="w-5 h-5 sm:w-4 sm:h-4" />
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
          </>
        )}
      </div>

      {/* Standalone Mermaid Studio Modal triggered from Snippet Carousel */}
      {isMermaidStudioOpen && (
        <MermaidModal
          isOpen={isMermaidStudioOpen}
          initialChart={`graph TD\n    Client[Web App] --> Gateway[API Gateway]\n    Gateway --> Service[Core Service]\n    Service --> DB[(SQLite WAL)]`}
          onClose={() => setIsMermaidStudioOpen(false)}
          onSave={handleApplyMermaidFromStudio}
        />
      )}
    </div>
  );
};
