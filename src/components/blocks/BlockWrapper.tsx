import React from 'react';
import {
  GripVertical,
  ChevronUp,
  ChevronDown,
  Trash2,
  GitBranch,
  Activity,
  FolderTree,
  CheckSquare,
  Table as TableIcon,
  AlertCircle,
  Lock,
  Heading as HeadingIcon,
  FileText,
  Code2,
  Image as ImageIcon,
  Minus,
} from 'lucide-react';
import { type BlockType } from '../../types/blocks';

interface BlockWrapperProps {
  id: string;
  type: BlockType;
  title?: string;
  index: number;
  totalBlocks: number;
  isDragging?: boolean;
  isRenderMode?: boolean;
  onUpdateTitle?: (newTitle: string) => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
  onDelete: () => void;
  onDragStart: (e: React.DragEvent) => void;
  onDragOver: (e: React.DragEvent) => void;
  onDrop: (e: React.DragEvent) => void;
  onDragEnd: () => void;
  children: React.ReactNode;
}

const TYPE_CONFIG: Record<
  BlockType,
  { label: string; icon: React.FC<{ className?: string }>; color: string }
> = {
  flowchart: {
    label: 'Flowchart',
    icon: GitBranch,
    color: 'text-purple-600 dark:text-purple-400 bg-purple-50 dark:bg-purple-950/50 border-purple-200 dark:border-purple-800/80',
  },
  sequence: {
    label: 'Sequence',
    icon: Activity,
    color: 'text-sky-600 dark:text-sky-400 bg-sky-50 dark:bg-sky-950/50 border-sky-200 dark:border-sky-800/80',
  },
  directory_tree: {
    label: 'Directory Tree',
    icon: FolderTree,
    color: 'text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800/80',
  },
  checklist: {
    label: 'Checklist',
    icon: CheckSquare,
    color: 'text-amber-600 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/50 border-amber-200 dark:border-amber-800/80',
  },
  table: {
    label: 'Table',
    icon: TableIcon,
    color: 'text-cyan-600 dark:text-cyan-400 bg-cyan-50 dark:bg-cyan-950/50 border-cyan-200 dark:border-cyan-800/80',
  },
  callout: {
    label: 'Callout',
    icon: AlertCircle,
    color: 'text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/50 border-rose-200 dark:border-rose-800/80',
  },
  masked_env: {
    label: 'Environment (.env)',
    icon: Lock,
    color: 'text-zinc-700 dark:text-zinc-300 bg-zinc-100 dark:bg-zinc-800 border-zinc-200 dark:border-zinc-700',
  },
  heading: {
    label: 'Heading',
    icon: HeadingIcon,
    color: 'text-indigo-600 dark:text-indigo-400 bg-indigo-50 dark:bg-indigo-950/50 border-indigo-200 dark:border-indigo-800/80',
  },
  text: {
    label: 'Notes',
    icon: FileText,
    color: 'text-zinc-600 dark:text-zinc-400 bg-zinc-100 dark:bg-zinc-800/60 border-zinc-200 dark:border-zinc-700',
  },
  code_snippet: {
    label: 'Code Snippet',
    icon: Code2,
    color: 'text-violet-600 dark:text-violet-400 bg-violet-50 dark:bg-violet-950/50 border-violet-200 dark:border-violet-800/80',
  },
  image: {
    label: 'Image',
    icon: ImageIcon,
    color: 'text-fuchsia-600 dark:text-fuchsia-400 bg-fuchsia-50 dark:bg-fuchsia-950/50 border-fuchsia-200 dark:border-fuchsia-800/80',
  },
  divider: {
    label: 'Divider',
    icon: Minus,
    color: 'text-zinc-600 dark:text-zinc-400 bg-zinc-100 dark:bg-zinc-800 border-zinc-200 dark:border-zinc-700',
  },
};

export const BlockWrapper: React.FC<BlockWrapperProps> = ({
  type,
  title,
  index,
  totalBlocks,
  isDragging = false,
  isRenderMode = false,
  onUpdateTitle,
  onMoveUp,
  onMoveDown,
  onDelete,
  onDragStart,
  onDragOver,
  onDrop,
  onDragEnd,
  children,
}) => {
  // Pure visual rendering mode: zero borders, zero controls, pure document flow
  if (isRenderMode) {
    return (
      <div className="relative my-2.5 transition-all">
        {title && type !== 'heading' && type !== 'text' && type !== 'code_snippet' && type !== 'divider' && (
          <h3 className="text-sm font-bold text-zinc-900 dark:text-zinc-100 mb-1.5">
            {title}
          </h3>
        )}
        {children}
      </div>
    );
  }

  const config = TYPE_CONFIG[type] || TYPE_CONFIG.text;
  const IconComponent = config.icon;
  const showTitleInput = type !== 'heading' && type !== 'text' && type !== 'code_snippet' && type !== 'divider';

  return (
    <div
      draggable
      onDragStart={onDragStart}
      onDragOver={onDragOver}
      onDrop={onDrop}
      onDragEnd={onDragEnd}
      className={`group relative rounded-xl transition-all duration-150 p-1 sm:p-2 ${
        isDragging
          ? 'opacity-40 ring-2 ring-indigo-400 dark:ring-indigo-600 scale-[0.99] bg-indigo-50/20'
          : 'hover:bg-zinc-50/70 dark:hover:bg-zinc-900/40 border border-transparent hover:border-zinc-200/80 dark:hover:border-zinc-800/80'
      }`}
    >
      {/* Sleek Floating Micro-Toolbar on hover/focus */}
      <div className="flex items-center justify-between pb-1 mb-1 opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity duration-150 select-none">
        <div className="flex items-center gap-1.5 flex-1 min-w-0">
          {/* Drag Handle */}
          <div
            className="cursor-grab active:cursor-grabbing p-1 rounded hover:bg-zinc-200/60 dark:hover:bg-zinc-800 text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200 transition"
            title="Drag to reorder"
          >
            <GripVertical className="w-3.5 h-3.5" />
          </div>

          {/* Type Badge */}
          <div
            className={`inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[0.625rem] font-semibold border ${config.color}`}
          >
            <IconComponent className="w-3 h-3" />
            <span>{config.label}</span>
          </div>

          {/* Block Title Input if supported */}
          {showTitleInput && onUpdateTitle && (
            <input
              type="text"
              value={title || ''}
              onChange={(e) => onUpdateTitle(e.target.value)}
              placeholder="Block title..."
              className="flex-1 max-w-xs text-xs font-medium text-zinc-700 dark:text-zinc-300 bg-transparent border-0 focus:ring-0 focus:outline-none placeholder:text-zinc-400 px-1 py-0.5 rounded hover:bg-zinc-100/60 dark:hover:bg-zinc-800/50"
            />
          )}
        </div>

        {/* Action Controls: Move Up, Move Down, Delete */}
        <div className="flex items-center gap-0.5 bg-white dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-lg p-0.5 shadow-2xs">
          <button
            type="button"
            onClick={onMoveUp}
            disabled={index === 0}
            className="p-1 rounded text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-700 disabled:opacity-20 disabled:pointer-events-none transition"
            title="Move block up"
            aria-label="Move block up"
          >
            <ChevronUp className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onMoveDown}
            disabled={index === totalBlocks - 1}
            className="p-1 rounded text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-700 disabled:opacity-20 disabled:pointer-events-none transition"
            title="Move block down"
            aria-label="Move block down"
          >
            <ChevronDown className="w-3.5 h-3.5" />
          </button>
          <div className="h-3 w-px bg-zinc-200 dark:bg-zinc-700 mx-0.5" />
          <button
            type="button"
            onClick={onDelete}
            className="p-1 rounded text-zinc-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition"
            title="Delete block"
            aria-label="Delete block"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Block Body Content */}
      <div className="px-1 py-0.5">{children}</div>
    </div>
  );
};
