import React, { useState } from 'react';
import {
  Plus,
  Trash2,
  CheckCircle2,
  Circle,
  Sparkles,
  GripVertical,
  ChevronRight,
  ChevronLeft,
  ArrowUp,
  ArrowDown,
  CornerDownRight,
  Heading2,
} from 'lucide-react';
import { MarkdownText } from '../MarkdownText';
import {
  createItemId,
  getSubtreeEnd,
  moveSubtree,
  parseChecklist,
  removeChecklistItem,
  serializeChecklist,
  shiftSubtree,
  type ChecklistItem as Item,
} from '../../lib/checklist';

interface ChecklistBlockProps {
  content: string;
  isRenderMode?: boolean;
  onChange: (newContent: string) => void;
}

const PRESETS = [
  {
    id: 'engineering-verification',
    label: 'Engineering Verification',
    content: `- [x] Architecture topology validated
- [x] Database transactions configured with WAL mode
- [ ] Automated end-to-end regression tests written
- [ ] Production rollback triggers documented`,
  },
  {
    id: 'security-compliance',
    label: 'Security & Auth',
    content: `- [x] All database queries use parameterized prepared statements
- [x] Secrets masked and excluded from version control
- [ ] Argon2 password hashing configured
- [ ] Rate limiting enabled on auth endpoints`,
  },
  {
    id: 'release-signoff',
    label: 'Release Sign-Off',
    content: `- [x] Unit test coverage verified
- [ ] Staging canary deployment verified
- [ ] Monitoring dashboards & alerting active
- [ ] Release notes published`,
  },
];

export const ChecklistBlock: React.FC<ChecklistBlockProps> = ({
  content,
  isRenderMode = false,
  onChange,
}) => {
  const items = parseChecklist(content);
  const [draggedIndex, setDraggedIndex] = useState<number | null>(null);
  const [dropTarget, setDropTarget] = useState<{
    index: number;
    position: 'before' | 'after';
  } | null>(null);

  const hasChildren = (index: number) =>
    index + 1 < items.length && items[index + 1].indent > items[index].indent;

  const canIndent = (index: number) =>
    index > 0 && items[index].indent < items[index - 1].indent + 2;

  const handleToggle = (index: number) => {
    const updated = items.map((item, i) =>
      i === index ? { ...item, completed: !item.completed } : item
    );
    onChange(serializeChecklist(updated));
  };

  const handleTextChange = (index: number, newText: string) => {
    const updated = items.map((item, i) =>
      i === index ? { ...item, text: newText } : item
    );
    onChange(serializeChecklist(updated));
  };

  const handleTextBlur = (index: number) => {
    const trimmed = items[index].text.trim();
    if (trimmed === items[index].text) return;
    const updated = items.map((item, i) =>
      i === index ? { ...item, text: trimmed } : item
    );
    onChange(serializeChecklist(updated));
  };

  const handleAddItem = () => {
    const updated: Item[] = [
      ...items,
      {
        id: createItemId(),
        completed: false,
        text: 'New task',
        indent: 0,
      },
    ];
    onChange(serializeChecklist(updated));
  };

  const handleAddSubHeading = () => {
    const parent: Item = {
      id: createItemId(),
      completed: false,
      text: 'New sub-heading',
      indent: 0,
    };
    const child: Item = {
      id: createItemId(),
      completed: false,
      text: 'New task',
      indent: 2,
    };
    onChange(serializeChecklist([...items, parent, child]));
  };

  const handleAddSubTask = (index: number) => {
    const end = getSubtreeEnd(items, index);
    const child: Item = {
      id: createItemId(),
      completed: false,
      text: 'New sub-task',
      indent: items[index].indent + 2,
    };
    const updated = [
      ...items.slice(0, end + 1),
      child,
      ...items.slice(end + 1),
    ];
    onChange(serializeChecklist(updated));
  };

  const handleIndent = (index: number) => {
    if (index === 0) return;
    const previous = items[index - 1];
    const targetIndent = previous.indent + 2;
    if (items[index].indent >= targetIndent) return;
    onChange(
      serializeChecklist(shiftSubtree(items, index, targetIndent - items[index].indent))
    );
  };

  const handleOutdent = (index: number) => {
    if (items[index].indent < 2) return;
    onChange(serializeChecklist(shiftSubtree(items, index, -2)));
  };

  const canMoveUp = (index: number) => {
    const indent = items[index].indent;
    for (let i = index - 1; i >= 0; i--) {
      if (items[i].indent === indent) return true;
      if (items[i].indent < indent) return false;
    }
    return false;
  };

  const canMoveDown = (index: number) => {
    const indent = items[index].indent;
    const end = getSubtreeEnd(items, index);
    for (let i = end + 1; i < items.length; i++) {
      if (items[i].indent === indent) return true;
      if (items[i].indent < indent) return false;
    }
    return false;
  };

  const handleMove = (index: number, direction: 'up' | 'down') => {
    const indent = items[index].indent;

    if (direction === 'up') {
      let target = -1;
      for (let i = index - 1; i >= 0; i--) {
        if (items[i].indent === indent) {
          target = i;
          break;
        }
        if (items[i].indent < indent) break;
      }
      if (target === -1) return;
      onChange(serializeChecklist(moveSubtree(items, index, target, 'before')));
      return;
    }

    const end = getSubtreeEnd(items, index);
    let target = -1;
    for (let i = end + 1; i < items.length; i++) {
      if (items[i].indent === indent) {
        target = i;
        break;
      }
      if (items[i].indent < indent) break;
    }
    if (target === -1) return;
    onChange(serializeChecklist(moveSubtree(items, index, target, 'after')));
  };

  const handleDeleteItem = (index: number) => {
    onChange(serializeChecklist(removeChecklistItem(items, index)));
  };

  const handleDragStart = (index: number) => (event: React.DragEvent) => {
    setDraggedIndex(index);
    setDropTarget(null);
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData('text/plain', String(index));
  };

  const handleDragOver = (index: number) => (event: React.DragEvent) => {
    if (draggedIndex === null) return;
    event.preventDefault();
    const rect = event.currentTarget.getBoundingClientRect();
    const position =
      event.clientY < rect.top + rect.height / 2 ? 'before' : 'after';
    setDropTarget({ index, position });
  };

  const handleDrop = (index: number) => (event: React.DragEvent) => {
    event.preventDefault();
    if (draggedIndex === null) {
      setDropTarget(null);
      return;
    }
    const position =
      dropTarget?.index === index ? dropTarget.position : 'after';
    onChange(
      serializeChecklist(moveSubtree(items, draggedIndex, index, position))
    );
    setDraggedIndex(null);
    setDropTarget(null);
  };

  const handleDragEnd = () => {
    setDraggedIndex(null);
    setDropTarget(null);
  };

  const completedCount = items.filter((item) => item.completed).length;
  const progressPercent =
    items.length > 0 ? Math.round((completedCount / items.length) * 100) : 0;

  const actionButtonClass =
    'p-0.5 rounded text-zinc-400 hover:text-amber-600 hover:bg-amber-50 dark:hover:bg-amber-950/40 disabled:opacity-30 disabled:pointer-events-none transition';

  // In publication rendering mode: clean interactive checklist without editing controls
  if (isRenderMode) {
    return (
      <div className="space-y-1.5 my-1">
        {items.map((item, index) => {
          const isSubHeading = hasChildren(index);
          return (
            <div
              key={item.id}
              onClick={() => handleToggle(index)}
              style={{ marginLeft: item.indent * 12 }}
              className={`flex items-center gap-2.5 py-1 px-1.5 rounded-lg cursor-pointer select-none transition ${
                isSubHeading
                  ? 'bg-amber-50/50 dark:bg-amber-950/10 border-l-2 border-amber-400/70'
                  : 'hover:bg-zinc-50 dark:hover:bg-zinc-900/40'
              }`}
            >
              <span className="flex-shrink-0 text-zinc-400 hover:text-amber-500 transition">
                {item.completed ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-500 fill-emerald-500/10" />
                ) : (
                  <Circle className="w-4 h-4" />
                )}
              </span>
              {isSubHeading && (
                <Heading2
                  className="w-3.5 h-3.5 flex-shrink-0 text-amber-500"
                  aria-label="Sub-heading"
                />
              )}
              <span
                className={`min-w-0 ${
                  isSubHeading ? 'text-sm font-semibold' : 'text-xs'
                } ${
                  item.completed
                    ? 'line-through text-zinc-400 dark:text-zinc-500'
                    : 'text-zinc-800 dark:text-zinc-200'
                }`}
              >
                <MarkdownText content={item.text} inline />
              </span>
            </div>
          );
        })}
      </div>
    );
  }

  return (
    <div className="space-y-2.5">
      {/* Presets and Progress */}
      <div className="flex flex-wrap items-center justify-between gap-1.5 pb-1 opacity-80 hover:opacity-100 transition-opacity">
        <div className="flex items-center gap-1 flex-wrap">
          <span className="text-[0.625rem] font-medium text-zinc-400 flex items-center gap-1">
            <Sparkles className="w-2.5 h-2.5 text-amber-500" /> Presets:
          </span>
          {PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => onChange(preset.content)}
              className="text-[0.625rem] px-1.5 py-0.5 rounded border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 hover:text-amber-600 font-medium transition"
            >
              {preset.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 text-xs">
          <span className="font-mono text-[0.625rem] text-zinc-400">
            {completedCount}/{items.length} ({progressPercent}%)
          </span>
          <div className="w-14 h-1.5 bg-zinc-200 dark:bg-zinc-800 rounded-full overflow-hidden">
            <div
              className="h-full bg-amber-500 rounded-full transition-all duration-300"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </div>
      </div>

      {/* Checklist items list */}
      <div className="space-y-1">
        {items.map((item, index) => {
          const isSubHeading = hasChildren(index);
          const isDropBefore =
            dropTarget?.index === index && dropTarget.position === 'before';
          const isDropAfter =
            dropTarget?.index === index && dropTarget.position === 'after';

          return (
            <div
              key={item.id}
              onDragOver={handleDragOver(index)}
              onDrop={handleDrop(index)}
              className={`flex items-center gap-1.5 p-1 rounded-lg border-t-2 border-b-2 transition group ${
                draggedIndex === index ? 'opacity-40' : ''
              } ${
                isSubHeading
                  ? 'bg-amber-50/50 dark:bg-amber-950/10 hover:bg-amber-100/60 dark:hover:bg-amber-950/20'
                  : 'hover:bg-zinc-100/50 dark:hover:bg-zinc-800/40'
              } ${
                isDropBefore
                  ? 'border-t-amber-500'
                  : 'border-t-transparent'
              } ${
                isDropAfter
                  ? 'border-b-amber-500'
                  : 'border-b-transparent'
              }`}
            >
              <span
                draggable
                onDragStart={handleDragStart(index)}
                onDragEnd={handleDragEnd}
                className="cursor-grab active:cursor-grabbing text-zinc-300 dark:text-zinc-600 hover:text-amber-500 flex-shrink-0"
                title="Drag to reorder"
                aria-label="Drag to reorder"
              >
                <GripVertical className="w-3.5 h-3.5" />
              </span>

              <button
                type="button"
                onClick={() => handleToggle(index)}
                className="flex-shrink-0 text-zinc-400 hover:text-amber-500 dark:hover:text-amber-400 transition"
                title={item.completed ? 'Mark uncompleted' : 'Mark completed'}
              >
                {item.completed ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-500 fill-emerald-500/10" />
                ) : (
                  <Circle className="w-4 h-4" />
                )}
              </button>

              {isSubHeading && (
                <Heading2
                  className="w-3.5 h-3.5 flex-shrink-0 text-amber-500"
                  aria-label="Sub-heading"
                />
              )}

              <input
                type="text"
                value={item.text}
                onChange={(event) => handleTextChange(index, event.target.value)}
                onBlur={() => handleTextBlur(index)}
                className={`flex-1 min-w-0 ${
                  isSubHeading ? 'text-sm font-semibold' : 'text-xs'
                } bg-transparent border-0 focus:ring-0 focus:outline-none py-0.5 ${
                  item.completed
                    ? 'line-through text-zinc-400 dark:text-zinc-500'
                    : 'text-zinc-800 dark:text-zinc-200'
                }`}
                placeholder="Task description..."
              />

              <div className="flex items-center gap-0.5 flex-shrink-0 opacity-100 sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100 transition-opacity">
                <button
                  type="button"
                  onClick={() => handleAddSubTask(index)}
                  className={actionButtonClass}
                  title="Add sub-task"
                  aria-label="Add sub-task"
                >
                  <CornerDownRight className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => handleIndent(index)}
                  disabled={!canIndent(index)}
                  className={actionButtonClass}
                  title="Indent (make child of previous item)"
                  aria-label="Indent item"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => handleOutdent(index)}
                  disabled={item.indent < 2}
                  className={actionButtonClass}
                  title="Outdent"
                  aria-label="Outdent item"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => handleMove(index, 'up')}
                  disabled={!canMoveUp(index)}
                  className={actionButtonClass}
                  title="Move up"
                  aria-label="Move item up"
                >
                  <ArrowUp className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => handleMove(index, 'down')}
                  disabled={!canMoveDown(index)}
                  className={actionButtonClass}
                  title="Move down"
                  aria-label="Move item down"
                >
                  <ArrowDown className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => handleDeleteItem(index)}
                  className={`${actionButtonClass} hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40`}
                  title="Delete task"
                  aria-label="Delete task"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          );
        })}
      </div>

      {/* Add actions */}
      <div className="flex items-center gap-3 pt-0.5">
        <button
          type="button"
          onClick={handleAddItem}
          className="flex items-center gap-1 text-[0.6875rem] font-medium text-amber-600 dark:text-amber-400 hover:text-amber-700"
        >
          <Plus className="w-3 h-3" />
          <span>Add task</span>
        </button>
        <button
          type="button"
          onClick={handleAddSubHeading}
          className="flex items-center gap-1 text-[0.6875rem] font-medium text-indigo-600 dark:text-indigo-400 hover:text-indigo-700"
        >
          <Heading2 className="w-3 h-3" />
          <span>Add sub-heading</span>
        </button>
      </div>
    </div>
  );
};
