import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  Save,
  Paperclip,
  Sparkles,
  Loader2,
  Download,
  X,
  GitBranch,
  Activity,
  FolderTree,
  CheckSquare,
  Table as TableIcon,
  AlertTriangle,
  Lock,
  Heading as HeadingIcon,
  FileText,
  FileCode,
  Code2,
  Image as ImageIcon,
  Edit3,
  Eye,
  ChevronDown,
} from 'lucide-react';
import { AttachmentUploader } from './AttachmentUploader';
import { updateFrontmatterTitle } from '../lib/frontmatter';
import {
  type LifecycleStage,
  type DocumentWithParsedFrontmatter,
  type UpsertDocumentInput,
  type Folder,
  LIFECYCLE_STAGE_CONFIG,
} from '@/types/vault';
import { ALL_TEMPLATES, type StandingOutTemplate } from '../lib/templates';
import { type BlockType, type DocumentBlock } from '../types/blocks';
import {
  markdownToBlocks,
  blocksToMarkdown,
  createDefaultBlock,
} from '../lib/blockSerializer';
import { generateDocxBlob } from '../lib/docxExporter';

// Visual Block Components
import { BlockWrapper } from './blocks/BlockWrapper';
import { FlowchartBlock } from './blocks/FlowchartBlock';
import { SequenceDiagramBlock } from './blocks/SequenceDiagramBlock';
import { DirectoryTreeBlock } from './blocks/DirectoryTreeBlock';
import { ChecklistBlock } from './blocks/ChecklistBlock';
import { TableBlock } from './blocks/TableBlock';
import { CalloutBlock } from './blocks/CalloutBlock';
import { HeadingBlock } from './blocks/HeadingBlock';
import { TextBlock } from './blocks/TextBlock';
import { MaskedEnvBlockCard } from './blocks/MaskedEnvBlockCard';
import { CodeSnippetBlock } from './blocks/CodeSnippetBlock';
import { ImageBlock } from './blocks/ImageBlock';

interface DocumentEditorProps {
  document: DocumentWithParsedFrontmatter | null;
  projectId: string;
  folders?: Folder[];
  initialFolderId?: string | null;
  initialStage?: LifecycleStage;
  onSave: (doc: UpsertDocumentInput) => Promise<void>;
  onCancel?: () => void;
}

export type SaveStatus = 'saved' | 'saving' | 'unsaved' | 'error';

// Everyday, friendly developer categories
const FRIENDLY_CATEGORIES: { id: LifecycleStage; label: string }[] = [
  { id: 'architecture', label: 'Architecture' },
  { id: 'development', label: 'API & Setup' },
  { id: 'testing', label: 'Testing' },
  { id: 'deployment', label: 'Deploy' },
  { id: 'backlog', label: 'Overview' },
  { id: 'notes', label: 'Notes' },
];

export const DocumentEditor: React.FC<DocumentEditorProps> = ({
  document,
  projectId,
  folders = [],
  initialFolderId,
  initialStage,
  onSave,
}) => {
  const resolvedInitialStage: LifecycleStage =
    document?.stage || initialStage || 'architecture';
  const defaultArchetype =
    LIFECYCLE_STAGE_CONFIG[resolvedInitialStage]?.defaultArchetypes[0] || 'adr';

  const [title, setTitle] = useState(
    document?.title || ''
  );
  const [stage, setStage] = useState<LifecycleStage>(resolvedInitialStage);
  const [archetype, setArchetype] = useState<string>(
    document?.archetype || defaultArchetype
  );
  const [folderId, setFolderId] = useState<string | null>(
    document?.folder_id !== undefined ? document.folder_id : (initialFolderId ?? null)
  );

  // Extract frontmatter string to preserve metadata on save
  const rawInitialContent = document?.content_md || '';
  const initialFmMatch = rawInitialContent.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/);
  const [frontmatter, setFrontmatter] = useState<string>(
    initialFmMatch ? initialFmMatch[0] : ''
  );

  // Initialize visual blocks from markdown content
  const [blocks, setBlocks] = useState<DocumentBlock[]>(() => {
    return markdownToBlocks(rawInitialContent);
  });

  const [viewMode, setViewMode] = useState<'edit' | 'render'>('render');
  const [showExportMenu, setShowExportMenu] = useState(false);
  const [draggedIndex, setDraggedIndex] = useState<number | null>(null);
  const [sidebarMode, setSidebarMode] = useState<'assets' | null>(null);
  const [saveStatus, setSaveStatus] = useState<SaveStatus>('saved');
  const [lastSavedTime, setLastSavedTime] = useState<Date | null>(
    document?.updated_at ? new Date(document.updated_at) : null
  );
  const [showTemplatePicker, setShowTemplatePicker] = useState<boolean>(
    !document
  );

  const saveTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const isSavingRef = useRef(false);
  const queuedSaveRef = useRef(false);

  // Keep a ref of the latest values to prevent stale closures in debounce timer
  const stateRef = useRef({
    title,
    stage,
    archetype,
    folderId,
    blocks,
    frontmatter,
    projectId,
    docId: document?.id,
  });

  stateRef.current = {
    title,
    stage,
    archetype,
    folderId,
    blocks,
    frontmatter,
    projectId,
    docId: document?.id,
  };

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
      blocks: curBlocks,
      frontmatter: curFm,
      projectId: curProjId,
      docId,
    } = stateRef.current;

    const compiledMd = blocksToMarkdown(curBlocks, curFm);

    // Don't save if both title and compiled content are empty
    if (!curTitle.trim() && !compiledMd.trim()) {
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
        content_md: compiledMd,
      });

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

  // Schedule auto-save on any change
  const scheduleAutoSave = useCallback(() => {
    setSaveStatus('unsaved');
    if (saveTimeoutRef.current) {
      clearTimeout(saveTimeoutRef.current);
    }
    saveTimeoutRef.current = setTimeout(() => {
      performSave();
    }, 1000);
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
    stateRef.current.title = newTitle;
    if (frontmatter) {
      const updatedFm = updateFrontmatterTitle(frontmatter, newTitle);
      setFrontmatter(updatedFm);
      stateRef.current.frontmatter = updatedFm;
    }
    scheduleAutoSave();
  };

  const handleManualSave = () => {
    if (saveTimeoutRef.current) {
      clearTimeout(saveTimeoutRef.current);
      saveTimeoutRef.current = null;
    }
    performSave();
  };

  // Block management actions
  const handleAddBlock = (type: BlockType, insertAtIndex?: number) => {
    const newBlock = createDefaultBlock(type);
    setBlocks((prev) => {
      if (insertAtIndex !== undefined && insertAtIndex >= 0) {
        const next = [...prev];
        next.splice(insertAtIndex + 1, 0, newBlock);
        return next;
      }
      return [...prev, newBlock];
    });
    scheduleAutoSave();
  };

  const handleDeleteBlock = (id: string) => {
    setBlocks((prev) => {
      const next = prev.filter((b) => b.id !== id);
      return next.length > 0 ? next : [createDefaultBlock('text')];
    });
    scheduleAutoSave();
  };

  const handleMoveBlock = (index: number, direction: 'up' | 'down') => {
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= blocks.length) return;
    setBlocks((prev) => {
      const next = [...prev];
      const [moved] = next.splice(index, 1);
      next.splice(targetIndex, 0, moved);
      return next;
    });
    scheduleAutoSave();
  };

  const handleUpdateBlockContent = (
    id: string,
    newContent: string,
    newMeta?: Record<string, any>
  ) => {
    setBlocks((prev) =>
      prev.map((b) => {
        if (b.id !== id) return b;
        return {
          ...b,
          content: newContent,
          meta: newMeta ? { ...b.meta, ...newMeta } : b.meta,
        };
      })
    );
    scheduleAutoSave();
  };

  const handleUpdateBlockTitle = (id: string, newTitle: string) => {
    setBlocks((prev) =>
      prev.map((b) => (b.id === id ? { ...b, title: newTitle } : b))
    );
    scheduleAutoSave();
  };

  // Drag and Drop handlers
  const handleDragStart = (index: number) => (e: React.DragEvent) => {
    setDraggedIndex(index);
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', String(index));
  };

  const handleDragOver = (index: number) => (e: React.DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
  };

  const handleDrop = (toIndex: number) => (e: React.DragEvent) => {
    e.preventDefault();
    if (draggedIndex === null || draggedIndex === toIndex) {
      setDraggedIndex(null);
      return;
    }
    setBlocks((prev) => {
      const next = [...prev];
      const [moved] = next.splice(draggedIndex, 1);
      next.splice(toIndex, 0, moved);
      return next;
    });
    setDraggedIndex(null);
    scheduleAutoSave();
  };

  const handleDragEnd = () => {
    setDraggedIndex(null);
  };

  // Template handling: auto-generates structured visual block foundation
  const handleApplyTemplate = (tmpl: StandingOutTemplate) => {
    setTitle(tmpl.defaultDocTitle);
    setStage(tmpl.stage);
    setArchetype(tmpl.archetype);

    const tmplFmMatch = tmpl.scaffoldMd.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/);
    const tmplFm = tmplFmMatch ? tmplFmMatch[0] : '';
    setFrontmatter(tmplFm);

    const templateBlocks = markdownToBlocks(tmpl.scaffoldMd);
    setBlocks(templateBlocks);

    stateRef.current.title = tmpl.defaultDocTitle;
    stateRef.current.stage = tmpl.stage;
    stateRef.current.archetype = tmpl.archetype;
    stateRef.current.frontmatter = tmplFm;
    stateRef.current.blocks = templateBlocks;

    setShowTemplatePicker(false);
    scheduleAutoSave();
  };

  const currentCategoryLabel =
    FRIENDLY_CATEGORIES.find((c) => c.id === stage)?.label || 'Overview';

  // Download exported markdown
  const handleDownloadMarkdown = () => {
    const rawTitle = title.trim() || document?.title || 'untitled-document';
    const sanitizedTitle =
      rawTitle
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '') || 'document';
    const filename = `${sanitizedTitle}.md`;

    const markdownOutput = blocksToMarkdown(blocks, frontmatter);
    const blob = new Blob([markdownOutput], { type: 'text/markdown;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = window.document.createElement('a');
    link.href = url;
    link.download = filename;
    window.document.body.appendChild(link);
    link.click();
    window.document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // Download exported Word document (.docx)
  const handleDownloadDocx = () => {
    const rawTitle = title.trim() || document?.title || 'untitled-document';
    const sanitizedTitle =
      rawTitle
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '') || 'document';
    const filename = `${sanitizedTitle}.docx`;

    const blob = generateDocxBlob(blocks, rawTitle, currentCategoryLabel);
    const url = URL.createObjectURL(blob);
    const link = window.document.createElement('a');
    link.href = url;
    link.download = filename;
    window.document.body.appendChild(link);
    link.click();
    window.document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // Insert attachment image/file
  const handleInsertAttachment = (tag: string) => {
    const newBlock: DocumentBlock = {
      id: 'b_' + Math.random().toString(36).substring(2, 9),
      type: 'text',
      content: tag,
    };
    setBlocks((prev) => [...prev, newBlock]);
    scheduleAutoSave();
  };

  const isRenderMode = viewMode === 'render';

  const renderBlockContent = (block: DocumentBlock) => {
    switch (block.type) {
      case 'flowchart':
        return (
          <FlowchartBlock
            content={block.content}
            isRenderMode={isRenderMode}
            onChange={(val) => handleUpdateBlockContent(block.id, val)}
          />
        );
      case 'sequence':
        return (
          <SequenceDiagramBlock
            content={block.content}
            isRenderMode={isRenderMode}
            onChange={(val) => handleUpdateBlockContent(block.id, val)}
          />
        );
      case 'directory_tree':
        return (
          <DirectoryTreeBlock
            content={block.content}
            isRenderMode={isRenderMode}
            onChange={(val) => handleUpdateBlockContent(block.id, val)}
          />
        );
      case 'checklist':
        return (
          <ChecklistBlock
            content={block.content}
            isRenderMode={isRenderMode}
            onChange={(val) => handleUpdateBlockContent(block.id, val)}
          />
        );
      case 'table':
        return (
          <TableBlock
            content={block.content}
            isRenderMode={isRenderMode}
            onChange={(val) => handleUpdateBlockContent(block.id, val)}
          />
        );
      case 'callout':
        return (
          <CalloutBlock
            content={block.content}
            tone={block.meta?.tone}
            isRenderMode={isRenderMode}
            onChange={(val, meta) => handleUpdateBlockContent(block.id, val, meta)}
          />
        );
      case 'heading':
        return (
          <HeadingBlock
            content={block.content}
            level={block.meta?.level}
            isRenderMode={isRenderMode}
            onChange={(val, meta) => handleUpdateBlockContent(block.id, val, meta)}
          />
        );
      case 'masked_env':
        return (
          <MaskedEnvBlockCard
            content={block.content}
            isRenderMode={isRenderMode}
            onChange={(val) => handleUpdateBlockContent(block.id, val)}
          />
        );
      case 'code_snippet':
        return (
          <CodeSnippetBlock
            content={block.content}
            title={block.title}
            language={block.meta?.language}
            filePath={block.meta?.filePath}
            lineNumber={block.meta?.lineNumber}
            description={block.meta?.description}
            theme={block.meta?.codeTheme}
            isRenderMode={isRenderMode}
            onChange={(val, meta, newTitle) => {
              handleUpdateBlockContent(block.id, val, meta);
              if (newTitle !== undefined) {
                handleUpdateBlockTitle(block.id, newTitle);
              }
            }}
          />
        );
      case 'image':
        return (
          <ImageBlock
            src={block.content}
            alt={block.meta?.alt}
            documentId={document?.id}
            isRenderMode={isRenderMode}
            onChange={(src, meta) => handleUpdateBlockContent(block.id, src, meta)}
          />
        );
      case 'divider':
        return (
          <div className="py-2">
            <hr className="border-0 border-t border-zinc-300 dark:border-zinc-700" />
          </div>
        );
      case 'text':
      default:
        return (
          <TextBlock
            content={block.content}
            isRenderMode={isRenderMode}
            onChange={(val) => handleUpdateBlockContent(block.id, val)}
          />
        );
    }
  };

  return (
    <div className="flex flex-col h-full bg-white dark:bg-zinc-950 overflow-hidden">
      {/* Sleek, Uncluttered Top Bar */}
      <div className="px-3 sm:px-5 py-2.5 sm:py-3 border-b border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-900/40 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-1 items-center gap-2 sm:gap-3 min-w-[200px]">
          {/* Title: Input when editing, clean text when in Document View */}
          {isRenderMode ? (
            <h1 className="flex-1 font-bold text-base sm:text-lg text-zinc-900 dark:text-zinc-100 truncate">
              {title || 'Untitled Document'}
            </h1>
          ) : (
            <input
              type="text"
              value={title}
              onChange={(e) => handleTitleChange(e.target.value)}
              placeholder="Document title..."
              className="flex-1 font-bold text-base sm:text-lg text-zinc-900 dark:text-zinc-100 bg-transparent border-0 focus:ring-0 focus:outline-none placeholder:text-zinc-400 min-w-[140px]"
            />
          )}
        </div>

        {/* Action Controls & Mode Switch */}
        <div className="flex items-center gap-1.5 sm:gap-2 flex-wrap">
          {/* Edit Mode <-> Visual Document View Switcher */}
          <div className="flex items-center bg-zinc-200/70 dark:bg-zinc-800 p-0.5 rounded-lg text-xs">
            <button
              type="button"
              onClick={() => setViewMode('edit')}
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md transition font-medium ${
                viewMode === 'edit'
                  ? 'bg-white dark:bg-zinc-900 text-indigo-600 dark:text-indigo-400 shadow-xs'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900'
              }`}
              title="Editing Mode"
            >
              <Edit3 className="w-3.5 h-3.5" />
              <span>Edit</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setViewMode('render');
                setSidebarMode(null);
              }}
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-md transition font-medium ${
                viewMode === 'render'
                  ? 'bg-white dark:bg-zinc-900 text-indigo-600 dark:text-indigo-400 shadow-xs'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900'
              }`}
              title="Unified Document View"
            >
              <Eye className="w-3.5 h-3.5" />
              <span>Document View</span>
            </button>
          </div>

          {/* Templates Scaffolder Button (when editing) */}
          {viewMode === 'edit' && (
            <button
              type="button"
              onClick={() => setShowTemplatePicker((prev) => !prev)}
              className={`flex items-center gap-1.5 px-2.5 py-1 sm:px-3 sm:py-1.5 rounded-lg border text-xs font-medium transition ${
                showTemplatePicker
                  ? 'bg-indigo-50 dark:bg-indigo-950/40 border-indigo-300 dark:border-indigo-700 text-indigo-600 dark:text-indigo-400 font-semibold shadow-2xs'
                  : 'border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800'
              }`}
              title="Scaffold document with an engineering template"
              id="doc-templates-toolbar-btn"
            >
              <Sparkles className="w-3.5 h-3.5 text-indigo-500" />
              <span className="hidden sm:inline">Templates</span>
            </button>
          )}

          {/* Attachments Drawer Toggle (when editing) */}
          {!isRenderMode && (
            <button
              type="button"
              onClick={() => setSidebarMode(sidebarMode === 'assets' ? null : 'assets')}
              className={`flex items-center gap-1.5 px-2.5 py-1 sm:px-3 sm:py-1.5 rounded-lg border text-xs font-medium transition ${
                sidebarMode === 'assets'
                  ? 'bg-indigo-50 dark:bg-indigo-950/40 border-indigo-300 dark:border-indigo-700 text-indigo-600 dark:text-indigo-400 font-semibold shadow-2xs'
                  : 'border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800'
              }`}
              title="Toggle Vault Asset manager"
              id="doc-assets-toolbar-btn"
            >
              <Paperclip className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Assets</span>
              <span className="font-mono text-[0.625rem]">({document?.attachments?.length || 0})</span>
            </button>
          )}

          {/* Export Dropdown (.md & .docx) */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setShowExportMenu((prev) => !prev)}
              className="flex items-center gap-1 px-2.5 py-1 sm:px-3 sm:py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800 text-xs font-medium shadow-2xs transition"
              title="Export document"
              id="export-doc-menu-btn"
            >
              <Download className="w-3.5 h-3.5 text-zinc-600 dark:text-zinc-400" />
              <span className="hidden sm:inline">Export</span>
              <ChevronDown className="w-3 h-3 text-zinc-400" />
            </button>

            {showExportMenu && (
              <div className="absolute right-0 mt-1.5 w-52 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl shadow-lg z-30 py-1 overflow-hidden animate-in fade-in duration-150">
                <button
                  type="button"
                  onClick={() => {
                    handleDownloadMarkdown();
                    setShowExportMenu(false);
                  }}
                  className="w-full text-left px-3 py-2 text-xs hover:bg-zinc-100 dark:hover:bg-zinc-800 flex items-center gap-2.5 transition"
                >
                  <FileCode className="w-4 h-4 text-indigo-500" />
                  <div>
                    <div className="font-semibold text-zinc-900 dark:text-zinc-100">Markdown (.md)</div>
                    <div className="text-[0.625rem] text-zinc-500">GitHub-compatible file</div>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    handleDownloadDocx();
                    setShowExportMenu(false);
                  }}
                  className="w-full text-left px-3 py-2 text-xs hover:bg-zinc-100 dark:hover:bg-zinc-800 flex items-center gap-2.5 transition border-t border-zinc-100 dark:border-zinc-800"
                >
                  <FileText className="w-4 h-4 text-sky-500" />
                  <div>
                    <div className="font-semibold text-zinc-900 dark:text-zinc-100">Word Document (.docx)</div>
                    <div className="text-[0.625rem] text-zinc-500">Word & Google Docs format</div>
                  </div>
                </button>
              </div>
            )}
          </div>

          {/* Save Button (when editing) */}
          {!isRenderMode && (
            <button
              type="button"
              onClick={handleManualSave}
              disabled={saveStatus === 'saving'}
              className="flex items-center gap-1.5 px-3 py-1 sm:px-4 sm:py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 text-white text-xs font-medium shadow-xs transition disabled:opacity-50"
              title="Save document"
              id="manual-save-btn"
            >
              {saveStatus === 'saving' ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Save className="w-3.5 h-3.5" />
              )}
              <span>{saveStatus === 'saving' ? 'Saving...' : 'Save'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Main Workspace: Unified Continuous Document Canvas */}
      <div className="flex-1 flex overflow-hidden relative">
        <div className="flex-1 overflow-y-auto">
          <div className="w-full max-w-6xl xl:max-w-7xl 2xl:max-w-[1440px] mx-auto py-5 px-3 sm:px-6 space-y-3">
            {/* Document Header in Visual Document View */}
            {isRenderMode && (
              <div className="pb-4 mb-4 border-b border-zinc-200/80 dark:border-zinc-800/80">
                <div className="flex items-center gap-2 flex-wrap mb-2">
                  <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md text-[0.625rem] font-bold uppercase tracking-wider bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800/60">
                    {currentCategoryLabel}
                  </div>
                </div>
                <h1 className="text-2xl sm:text-3xl font-extrabold text-zinc-950 dark:text-white leading-tight">
                  {title || 'Untitled Document'}
                </h1>
                {lastSavedTime && (
                  <p className="text-[0.6875rem] text-zinc-400 mt-1">
                    Last updated {lastSavedTime.toLocaleDateString([], { month: 'short', day: 'numeric', year: 'numeric' })} at {lastSavedTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </p>
                )}
              </div>
            )}

            {/* Quick-Action Editing Shelf at top (Editing mode only): Document Type & Folder dropdowns on left, Element buttons on right */}
            {!isRenderMode && (
              <div className="flex items-center justify-between pb-2.5 mb-2 border-b border-zinc-100 dark:border-zinc-800/80 gap-2.5 flex-wrap">
                {/* Left: Document Type and Folder Selectors */}
                <div className="flex items-center gap-2 flex-wrap">
                  <select
                    value={stage}
                    onChange={(e) => {
                      const newStage = e.target.value as LifecycleStage;
                      setStage(newStage);
                      stateRef.current.stage = newStage;
                      const allowedArchetypes =
                        LIFECYCLE_STAGE_CONFIG[newStage]?.defaultArchetypes || [];
                      const nextArch = allowedArchetypes[0] || 'adr';
                      setArchetype(nextArch);
                      stateRef.current.archetype = nextArch;
                      scheduleAutoSave();
                    }}
                    className="text-xs font-semibold px-2.5 py-1 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-800 dark:text-zinc-200 focus:outline-none focus:ring-1 focus:ring-indigo-500 shadow-2xs"
                    title="Document Category / Type"
                  >
                    {FRIENDLY_CATEGORIES.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.label}
                      </option>
                    ))}
                  </select>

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
                      <option value="">📁 Root</option>
                      {folders.map((f) => (
                        <option key={f.id} value={f.id}>
                          📁 {f.name}
                        </option>
                      ))}
                    </select>
                  )}
                </div>

                <div className="flex items-center gap-1.5 flex-wrap">
                  <button
                    type="button"
                    onClick={() => handleAddBlock('flowchart')}
                    className="flex items-center gap-1 text-[0.6875rem] font-medium px-2 py-0.5 rounded-md border border-purple-200 dark:border-purple-800/80 bg-purple-50/70 dark:bg-purple-950/40 text-purple-700 dark:text-purple-300 hover:bg-purple-100 transition"
                  >
                    <GitBranch className="w-3 h-3 text-purple-600" />
                    <span>Flowchart</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleAddBlock('sequence')}
                    className="flex items-center gap-1 text-[0.6875rem] font-medium px-2 py-0.5 rounded-md border border-sky-200 dark:border-sky-800/80 bg-sky-50/70 dark:bg-sky-950/40 text-sky-700 dark:text-sky-300 hover:bg-sky-100 transition"
                  >
                    <Activity className="w-3 h-3 text-sky-600" />
                    <span>Sequence</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleAddBlock('directory_tree')}
                    className="flex items-center gap-1 text-[0.6875rem] font-medium px-2 py-0.5 rounded-md border border-emerald-200 dark:border-emerald-800/80 bg-emerald-50/70 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 transition"
                  >
                    <FolderTree className="w-3 h-3 text-emerald-600" />
                    <span>Tree</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleAddBlock('checklist')}
                    className="flex items-center gap-1 text-[0.6875rem] font-medium px-2 py-0.5 rounded-md border border-amber-200 dark:border-amber-800/80 bg-amber-50/70 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 hover:bg-amber-100 transition"
                  >
                    <CheckSquare className="w-3 h-3 text-amber-600" />
                    <span>Checklist</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleAddBlock('table')}
                    className="flex items-center gap-1 text-[0.6875rem] font-medium px-2 py-0.5 rounded-md border border-cyan-200 dark:border-cyan-800/80 bg-cyan-50/70 dark:bg-cyan-950/40 text-cyan-700 dark:text-cyan-300 hover:bg-cyan-100 transition"
                  >
                    <TableIcon className="w-3 h-3 text-cyan-600" />
                    <span>Table</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleAddBlock('callout')}
                    className="flex items-center gap-1 text-[0.6875rem] font-medium px-2 py-0.5 rounded-md border border-rose-200 dark:border-rose-800/80 bg-rose-50/70 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 hover:bg-rose-100 transition"
                  >
                    <AlertTriangle className="w-3 h-3 text-rose-600" />
                    <span>Callout</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleAddBlock('heading')}
                    className="flex items-center gap-1 text-[0.6875rem] font-medium px-2 py-0.5 rounded-md border border-indigo-200 dark:border-indigo-800/80 bg-indigo-50/70 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 hover:bg-indigo-100 transition"
                  >
                    <HeadingIcon className="w-3 h-3 text-indigo-600" />
                    <span>Heading</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleAddBlock('text')}
                    className="flex items-center gap-1 text-[0.6875rem] font-medium px-2 py-0.5 rounded-md border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-700 transition"
                  >
                    <FileText className="w-3 h-3 text-zinc-500" />
                    <span>Notes</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleAddBlock('code_snippet')}
                    className="flex items-center gap-1 text-[0.6875rem] font-medium px-2 py-0.5 rounded-md border border-violet-200 dark:border-violet-800/80 bg-violet-50/70 dark:bg-violet-950/40 text-violet-700 dark:text-violet-300 hover:bg-violet-100 transition"
                    title="Insert Code Snippet / Function Card"
                  >
                    <Code2 className="w-3 h-3 text-violet-600" />
                    <span>Snippet</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleAddBlock('masked_env')}
                    className="flex items-center gap-1 text-[0.6875rem] font-medium px-2 py-0.5 rounded-md border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-700 transition"
                  >
                    <Lock className="w-3 h-3 text-zinc-500" />
                    <span>.env</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => handleAddBlock('image')}
                    className="flex items-center gap-1 text-[0.6875rem] font-medium px-2 py-0.5 rounded-md border border-fuchsia-200 dark:border-fuchsia-800/80 bg-fuchsia-50/70 dark:bg-fuchsia-950/40 text-fuchsia-700 dark:text-fuchsia-300 hover:bg-fuchsia-100 transition"
                    title="Insert Image / PNG"
                  >
                    <ImageIcon className="w-3 h-3 text-fuchsia-600" />
                    <span>Image</span>
                  </button>
                </div>
              </div>
            )}

            {/* List of Unified Visual Blocks */}
            <div className="space-y-1">
              {blocks.map((block, index) => (
                <BlockWrapper
                  key={block.id}
                  id={block.id}
                  type={block.type}
                  title={block.title}
                  index={index}
                  totalBlocks={blocks.length}
                  isDragging={draggedIndex === index}
                  isRenderMode={isRenderMode}
                  onUpdateTitle={(newTitle) => handleUpdateBlockTitle(block.id, newTitle)}
                  onMoveUp={() => handleMoveBlock(index, 'up')}
                  onMoveDown={() => handleMoveBlock(index, 'down')}
                  onDelete={() => handleDeleteBlock(block.id)}
                  onDragStart={handleDragStart(index)}
                  onDragOver={handleDragOver(index)}
                  onDrop={handleDrop(index)}
                  onDragEnd={handleDragEnd}
                >
                  {renderBlockContent(block)}
                </BlockWrapper>
              ))}
            </div>

            {/* Bottom "+ Add Block" Shelf (Editing mode only) */}
            {!isRenderMode && (
              <div className="pt-6 pb-12 flex justify-center">
                <div className="flex items-center gap-1.5 p-1 rounded-xl border border-zinc-200/80 dark:border-zinc-800/80 bg-zinc-50/60 dark:bg-zinc-900/40 shadow-xs flex-wrap justify-center">
                  <span className="text-[0.6875rem] text-zinc-400 font-medium px-2">
                    + Add section:
                  </span>
                  <button
                    type="button"
                    onClick={() => handleAddBlock('flowchart')}
                    className="text-xs font-medium px-2.5 py-1 rounded-lg bg-white dark:bg-zinc-800 border border-purple-200 dark:border-purple-800 text-purple-700 dark:text-purple-300 hover:bg-purple-50 transition"
                  >
                    Flowchart
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAddBlock('sequence')}
                    className="text-xs font-medium px-2.5 py-1 rounded-lg bg-white dark:bg-zinc-800 border border-sky-200 dark:border-sky-800 text-sky-700 dark:text-sky-300 hover:bg-sky-50 transition"
                  >
                    Sequence Diagram
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAddBlock('directory_tree')}
                    className="text-xs font-medium px-2.5 py-1 rounded-lg bg-white dark:bg-zinc-800 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-50 transition"
                  >
                    Directory Tree
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAddBlock('checklist')}
                    className="text-xs font-medium px-2.5 py-1 rounded-lg bg-white dark:bg-zinc-800 border border-amber-200 dark:border-amber-800 text-amber-700 dark:text-amber-300 hover:bg-amber-50 transition"
                  >
                    Checklist
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAddBlock('table')}
                    className="text-xs font-medium px-2.5 py-1 rounded-lg bg-white dark:bg-zinc-800 border border-cyan-200 dark:border-cyan-800 text-cyan-700 dark:text-cyan-300 hover:bg-cyan-50 transition"
                  >
                    Table
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAddBlock('code_snippet')}
                    className="text-xs font-medium px-2.5 py-1 rounded-lg bg-white dark:bg-zinc-800 border border-violet-200 dark:border-violet-800 text-violet-700 dark:text-violet-300 hover:bg-violet-50 transition"
                  >
                    Code Snippet
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAddBlock('text')}
                    className="text-xs font-medium px-2.5 py-1 rounded-lg bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 transition"
                  >
                    Notes
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAddBlock('image')}
                    className="text-xs font-medium px-2.5 py-1 rounded-lg bg-white dark:bg-zinc-800 border border-fuchsia-200 dark:border-fuchsia-800 text-fuchsia-700 dark:text-fuchsia-300 hover:bg-fuchsia-50 transition"
                  >
                    Image
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAddBlock('divider')}
                    className="text-xs font-medium px-2.5 py-1 rounded-lg bg-white dark:bg-zinc-800 border border-zinc-300 dark:border-zinc-600 text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 transition"
                  >
                    Divider
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Template Picker Overlay Modal */}
        {showTemplatePicker && (
          <div className="absolute inset-0 bg-white/95 dark:bg-zinc-950/95 z-30 overflow-y-auto p-4 sm:p-6 backdrop-blur-xs flex flex-col justify-between">
            <div className="max-w-6xl mx-auto w-full space-y-4">
              <div className="flex items-center justify-between pb-3 border-b border-zinc-200 dark:border-zinc-800">
                <div>
                  <h3 className="text-base font-bold text-zinc-900 dark:text-white flex items-center gap-2">
                    <Sparkles className="w-5 h-5 text-indigo-600" />
                    <span>Scaffold with a Proven Engineering Template</span>
                  </h3>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400">
                    Instantly populates structured visual blocks with architecture flowcharts, trade-off matrices, and checklists.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowTemplatePicker(false)}
                  className="text-xs text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200 p-1.5 rounded-lg hover:bg-zinc-200/60 dark:hover:bg-zinc-800 transition flex items-center gap-1"
                  title="Close templates and continue editing blocks"
                  id="close-template-picker-btn"
                >
                  <X className="w-4 h-4" />
                  <span>Close</span>
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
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
                        <span className="text-[0.625rem] font-mono px-2 py-0.5 rounded-full bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 border border-indigo-200/50 dark:border-indigo-800/50 uppercase">
                          {tmpl.stage}
                        </span>
                      </div>
                      <p className="text-xs text-zinc-600 dark:text-zinc-400 mt-1">
                        {tmpl.shortDesc}
                      </p>
                      <p className="text-[0.6875rem] text-zinc-500 dark:text-zinc-400 italic mt-1">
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
                        <span>Apply Template Foundation</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <div className="pt-2 text-center">
                <button
                  type="button"
                  onClick={() => setShowTemplatePicker(false)}
                  className="text-xs text-zinc-500 hover:text-indigo-600 dark:text-zinc-400 dark:hover:text-indigo-400 underline font-medium cursor-pointer transition"
                >
                  Or continue building custom blocks from scratch →
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Vault Asset Drawer */}
        {sidebarMode === 'assets' && (
          <>
            <div
              className="fixed inset-0 bg-black/50 z-30 sm:hidden"
              onClick={() => setSidebarMode(null)}
            />
            <aside
              className="fixed inset-y-0 right-0 max-w-full sm:relative sm:inset-auto w-full sm:w-80 md:w-88 border-l border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 flex flex-col flex-shrink-0 z-40 sm:z-10 shadow-2xl sm:shadow-none"
              id="document-editor-sidebar"
            >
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
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="flex-1 overflow-y-auto p-4">
                <AttachmentUploader
                  documentId={document?.id}
                  attachments={document?.attachments}
                  onInsertMarkdown={handleInsertAttachment}
                />
              </div>
            </aside>
          </>
        )}
      </div>
    </div>
  );
};
