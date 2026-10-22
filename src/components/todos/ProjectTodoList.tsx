import React, { useState, useMemo } from 'react';
import {
  CheckSquare,
  Plus,
  Trash2,
  Folder as FolderIcon,
  FileText,
  CheckCircle2,
  Circle,
  TrendingUp,
  Archive,
  RotateCcw,
} from 'lucide-react';
import type {
  Folder,
  Project,
  DocumentWithParsedFrontmatter,
  TodoItem,
  ArchiveRecord,
} from '@/types/vault';
import { getChecklistArchiveTarget } from '../../lib/todoSync';

interface ProjectTodoListProps {
  project: Project;
  folders: Folder[];
  documents: DocumentWithParsedFrontmatter[];
  todos: TodoItem[];
  archives: ArchiveRecord[];
  selectedFolderId: string | 'all' | 'root';
  onSelectFolder: (folderId: string | 'all' | 'root') => void;
  onToggleTodo: (todo: TodoItem) => Promise<void>;
  onCreateTodo: (input: {
    text: string;
    folder_id?: string | null;
    document_id?: string | null;
  }) => Promise<void>;
  onDeleteTodo: (todo: TodoItem) => Promise<void>;
  onArchiveTodo: (todo: TodoItem) => Promise<void>;
  onArchiveCompleted: (todos: TodoItem[]) => Promise<void>;
  onArchiveChecklist: (todos: TodoItem[]) => Promise<void>;
  onRestoreArchive: (archive: ArchiveRecord) => Promise<void>;
  onNavigateToDoc: (docId: string) => void;
}

const getColumnPriority = (title: string) => {
  const lower = title.toLowerCase();
  if (lower.includes('in-progress') || lower.includes('in progress')) return 0;
  if (lower.includes('next steps') || lower.includes('immediate next')) return 1;
  if (lower.includes('last completed') || lower.includes('completed work')) return 2;
  if (lower.includes('known quirks') || lower.includes('tech debt')) return 3;
  if (lower.includes('general tasks')) return 99;
  return 10;
};

const getColumnAccent = (title: string) => {
  const lower = title.toLowerCase();
  if (lower.includes('in-progress') || lower.includes('in progress')) return 'bg-amber-500';
  if (lower.includes('next steps') || lower.includes('immediate next')) return 'bg-indigo-500';
  if (lower.includes('last completed') || lower.includes('completed work')) return 'bg-emerald-500';
  if (lower.includes('known quirks') || lower.includes('tech debt')) return 'bg-rose-500';
  return 'bg-zinc-400 dark:bg-zinc-500';
};

export const ProjectTodoList: React.FC<ProjectTodoListProps> = ({
  project,
  folders,
  documents,
  todos,
  archives,
  selectedFolderId,
  onSelectFolder,
  onToggleTodo,
  onCreateTodo,
  onDeleteTodo,
  onArchiveTodo,
  onArchiveCompleted,
  onArchiveChecklist,
  onRestoreArchive,
  onNavigateToDoc,
}) => {
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'completed' | 'archived'>('all');
  const [newQuickTaskText, setNewQuickTaskText] = useState('');
  const [quickTaskFolderId, setQuickTaskFolderId] = useState<string>('');

  // Filter tasks based on selected folder/scope
  const scopedTodos = useMemo(() => {
    if (selectedFolderId === 'all') return todos;
    if (selectedFolderId === 'root') return todos.filter((t) => !t.folder_id);
    return todos.filter((t) => t.folder_id === selectedFolderId);
  }, [todos, selectedFolderId]);

  const { activeTodos, archivedTodos } = useMemo(() => {
    const archivedTaskTargets = new Set(
      archives.filter((archive) => archive.scope === 'task').map((archive) => archive.target_id)
    );
    const archivedChecklistTargets = new Set(
      archives
        .filter((archive) => archive.scope === 'checklist')
        .map((archive) => archive.target_id)
    );

    const isArchived = (todo: TodoItem) => {
      if (archivedTaskTargets.has(todo.id)) return true;
      if (todo.source === 'doc_checklist' && todo.document_id) {
        return archivedChecklistTargets.has(
          getChecklistArchiveTarget(todo.document_id, todo.section_title)
        );
      }
      return false;
    };

    const active: TodoItem[] = [];
    const archived: TodoItem[] = [];
    for (const todo of scopedTodos) {
      (isArchived(todo) ? archived : active).push(todo);
    }
    return { activeTodos: active, archivedTodos: archived };
  }, [scopedTodos, archives]);

  // Further filter by status (All, Active, Completed, Archived)
  const filteredTodos = useMemo(() => {
    if (statusFilter === 'active') return activeTodos.filter((t) => !t.completed);
    if (statusFilter === 'completed') return activeTodos.filter((t) => t.completed);
    if (statusFilter === 'archived') return archivedTodos;
    return activeTodos;
  }, [activeTodos, archivedTodos, statusFilter]);

  // Overall metrics
  const totalCount = activeTodos.length;
  const completedCount = activeTodos.filter((t) => t.completed).length;
  const activeCount = totalCount - completedCount;
  const completionPercentage = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

  // Group filtered todos into Kanban columns by their source section heading
  const kanbanColumns = useMemo(() => {
    const columns = new Map<string, { key: string; title: string; todos: TodoItem[] }>();

    filteredTodos.forEach((todo) => {
      const title = todo.section_title?.trim() || 'General Tasks';
      const key = title.toLowerCase().replace(/\s+/g, ' ');
      const existing = columns.get(key);
      if (existing) {
        existing.todos.push(todo);
      } else {
        columns.set(key, { key, title, todos: [todo] });
      }
    });

    return Array.from(columns.values())
      .map((column) => ({
        ...column,
        todos: [...column.todos].sort(
          (a, b) => Number(a.completed) - Number(b.completed)
        ),
      }))
      .sort(
        (a, b) =>
          getColumnPriority(a.title) - getColumnPriority(b.title) ||
          a.title.localeCompare(b.title)
      );
  }, [filteredTodos]);

  const handleQuickAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newQuickTaskText.trim()) return;

    await onCreateTodo({
      text: newQuickTaskText.trim(),
      folder_id: quickTaskFolderId || (selectedFolderId !== 'all' && selectedFolderId !== 'root' ? selectedFolderId : null),
    });

    setNewQuickTaskText('');
  };

  const findRestoreTarget = (todo: TodoItem): ArchiveRecord | undefined => {
    if (todo.source === 'doc_checklist' && todo.document_id) {
      const checklistArchive = archives.find(
        (archive) =>
          archive.scope === 'checklist' &&
          archive.target_id ===
            getChecklistArchiveTarget(todo.document_id!, todo.section_title)
      );
      if (checklistArchive) return checklistArchive;
    }
    return archives.find(
      (archive) => archive.scope === 'task' && archive.target_id === todo.id
    );
  };

  return (
    <div className="flex-1 overflow-y-auto bg-zinc-50/50 dark:bg-zinc-950">
      <div className="w-full max-w-6xl xl:max-w-7xl 2xl:max-w-[1440px] mx-auto py-5 px-3 sm:px-6 space-y-5">
        
        {/* Top Controls & Metrics Card */}
        <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 shadow-2xs space-y-4">
          <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3">
            {/* Filter Pills */}
            <div className="flex flex-wrap items-center gap-1.5 bg-zinc-100 dark:bg-zinc-800 p-1 rounded-xl text-xs font-semibold self-start">
              <button
                type="button"
                onClick={() => setStatusFilter('all')}
                className={`px-3 py-1 rounded-lg transition ${
                  statusFilter === 'all'
                    ? 'bg-white dark:bg-zinc-900 text-indigo-600 dark:text-indigo-400 shadow-xs'
                    : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
                }`}
              >
                All ({activeTodos.length})
              </button>
              <button
                type="button"
                onClick={() => setStatusFilter('active')}
                className={`px-3 py-1 rounded-lg transition ${
                  statusFilter === 'active'
                    ? 'bg-white dark:bg-zinc-900 text-indigo-600 dark:text-indigo-400 shadow-xs'
                    : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
                }`}
              >
                Active ({activeCount})
              </button>
              <button
                type="button"
                onClick={() => setStatusFilter('completed')}
                className={`px-3 py-1 rounded-lg transition ${
                  statusFilter === 'completed'
                    ? 'bg-white dark:bg-zinc-900 text-indigo-600 dark:text-indigo-400 shadow-xs'
                    : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
                }`}
              >
                Done ({completedCount})
              </button>
              <button
                type="button"
                onClick={() => setStatusFilter('archived')}
                className={`px-3 py-1 rounded-lg transition ${
                  statusFilter === 'archived'
                    ? 'bg-white dark:bg-zinc-900 text-indigo-600 dark:text-indigo-400 shadow-xs'
                    : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
                }`}
              >
                Archived ({archivedTodos.length})
              </button>
            </div>

            {/* Quick Completion Stats & Bulk Archive */}
            {statusFilter === 'archived' ? (
              <div className="flex items-center gap-2 text-xs">
                <Archive className="w-4 h-4 text-amber-500" />
                <span className="font-bold text-zinc-800 dark:text-zinc-200">
                  {archivedTodos.length} archived item{archivedTodos.length === 1 ? '' : 's'}
                </span>
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <TrendingUp className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                <span className="font-bold text-zinc-800 dark:text-zinc-200">
                  {completedCount} of {totalCount} tasks completed
                </span>
                <span className="font-mono font-bold text-indigo-600 dark:text-indigo-400">
                  ({completionPercentage}%)
                </span>
                {completedCount > 0 && (
                  <button
                    type="button"
                    onClick={() => onArchiveCompleted(activeTodos.filter((t) => t.completed))}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-700 text-[0.6875rem] font-semibold transition"
                    title="Archive all completed tasks in this view"
                  >
                    <Archive className="w-3 h-3" />
                    <span>Archive done ({completedCount})</span>
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Progress Bar */}
          {statusFilter !== 'archived' && (
            <div className="w-full h-2 rounded-full bg-zinc-100 dark:bg-zinc-800 overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-indigo-500 to-emerald-500 rounded-full transition-all duration-300"
                style={{ width: `${completionPercentage}%` }}
              />
            </div>
          )}

          {/* Top Quick Add Bar */}
          {statusFilter !== 'archived' && (
          <form onSubmit={handleQuickAdd} className="flex items-center gap-2 flex-wrap">
            <input
              type="text"
              value={newQuickTaskText}
              onChange={(e) => setNewQuickTaskText(e.target.value)}
              placeholder="Add a new project or component task..."
              className="flex-1 text-xs px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-none focus:ring-1 focus:ring-indigo-500"
            />
            {folders.length > 0 && (
              <select
                value={quickTaskFolderId}
                onChange={(e) => setQuickTaskFolderId(e.target.value)}
                className="text-xs px-2.5 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 focus:outline-none focus:ring-1 focus:ring-indigo-500"
              >
                <option value="">📁 Root / Project-wide</option>
                {folders.map((f) => (
                  <option key={f.id} value={f.id}>
                    📁 {f.name}
                  </option>
                ))}
              </select>
            )}
            <button
              type="submit"
              disabled={!newQuickTaskText.trim()}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 text-white text-xs font-semibold shadow-xs transition disabled:opacity-50"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add Task</span>
            </button>
          </form>
          )}
        </div>

        {/* Kanban board grouped by document section headings */}
        {filteredTodos.length === 0 ? (
          <div className="p-10 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-center space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-800/60 flex items-center justify-center mx-auto text-indigo-600 dark:text-indigo-400">
              {statusFilter === 'archived' ? (
                <Archive className="w-6 h-6" />
              ) : (
                <CheckSquare className="w-6 h-6" />
              )}
            </div>
            <h3 className="text-base font-bold text-zinc-900 dark:text-white">
              {statusFilter === 'archived' ? 'Nothing archived yet' : 'No tasks found in this view'}
            </h3>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 max-w-md mx-auto">
              {statusFilter === 'archived'
                ? 'Archived tasks and checklists will appear here. Use the archive buttons on the board to move work out of the active view.'
                : 'Add tasks using the input above, or write checklists (- [ ] task) inside any document. The To-Do page automatically listens to document checklists!'}
            </p>
          </div>
        ) : (
          <div className="flex items-start gap-3 overflow-x-auto pb-3 -mx-1 px-1 snap-x">
            {kanbanColumns.map((column) => {
              const columnDone = column.todos.filter((t) => t.completed).length;
              const columnTotal = column.todos.length;
              const columnPercentage =
                columnTotal > 0 ? Math.round((columnDone / columnTotal) * 100) : 0;
              const columnDocTodos = column.todos.filter(
                (todo) => todo.source === 'doc_checklist' && todo.document_id
              );
              const checklistArchive =
                statusFilter === 'archived'
                  ? archives.find(
                      (archive) =>
                        archive.scope === 'checklist' &&
                        columnDocTodos.some(
                          (todo) =>
                            archive.target_id ===
                            getChecklistArchiveTarget(todo.document_id!, todo.section_title)
                        )
                    )
                  : undefined;

              return (
                <section
                  key={column.key}
                  className="w-[290px] sm:w-[320px] flex-shrink-0 snap-start rounded-2xl border border-zinc-200/90 dark:border-zinc-800 bg-white dark:bg-zinc-900/70 shadow-2xs overflow-hidden"
                >
                  <div className="p-3 border-b border-zinc-200/80 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-900/60">
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-start gap-2 min-w-0">
                        <span
                          className={`mt-1 w-2 h-2 rounded-full flex-shrink-0 ${getColumnAccent(column.title)}`}
                        />
                        <h3
                          className="text-xs font-bold leading-snug text-zinc-900 dark:text-white line-clamp-2"
                          title={column.title}
                        >
                          {column.title}
                        </h3>
                      </div>
                      <div className="flex items-center gap-1 flex-shrink-0">
                        <span className="text-[0.625rem] font-mono px-1.5 py-0.5 rounded-full bg-zinc-200/80 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400 font-semibold">
                          {columnDone}/{columnTotal}
                        </span>
                        {statusFilter === 'archived' ? (
                          checklistArchive && (
                            <button
                              type="button"
                              onClick={() => onRestoreArchive(checklistArchive)}
                              className="p-1 rounded-md text-zinc-400 hover:text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 transition"
                              title="Restore this checklist"
                            >
                              <RotateCcw className="w-3.5 h-3.5" />
                            </button>
                          )
                        ) : (
                          columnDocTodos.length > 0 && (
                            <button
                              type="button"
                              onClick={() => onArchiveChecklist(column.todos)}
                              className="p-1 rounded-md text-zinc-400 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 transition"
                              title="Archive this checklist"
                            >
                              <Archive className="w-3.5 h-3.5" />
                            </button>
                          )
                        )}
                      </div>
                    </div>
                    <div className="mt-2 h-1 rounded-full bg-zinc-200/70 dark:bg-zinc-800 overflow-hidden">
                      <div
                        className="h-full bg-indigo-500 rounded-full transition-all duration-300"
                        style={{ width: `${columnPercentage}%` }}
                      />
                    </div>
                  </div>

                  <div className="p-2 space-y-2">
                    {column.todos.map((todo) => {
                      const restoreTarget = findRestoreTarget(todo);
                      return (
                        <KanbanTaskCard
                          key={todo.id}
                          todo={todo}
                          isArchivedView={statusFilter === 'archived'}
                          onToggle={() => onToggleTodo(todo)}
                          onDelete={() => onDeleteTodo(todo)}
                          onArchive={() => onArchiveTodo(todo)}
                          onRestore={
                            restoreTarget?.scope === 'task'
                              ? () => onRestoreArchive(restoreTarget)
                              : undefined
                          }
                          onNavigateDoc={() =>
                            todo.document_id ? () => onNavigateToDoc(todo.document_id!) : undefined
                          }
                        />
                      );
                    })}
                  </div>
                </section>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

// Sub-component for an individual Kanban task card
interface KanbanTaskCardProps {
  todo: TodoItem;
  isArchivedView?: boolean;
  onToggle: () => void;
  onDelete: () => void;
  onArchive?: () => void;
  onRestore?: () => void;
  onNavigateDoc?: () => void;
}

const KanbanTaskCard: React.FC<KanbanTaskCardProps> = ({
  todo,
  isArchivedView = false,
  onToggle,
  onDelete,
  onArchive,
  onRestore,
  onNavigateDoc,
}) => {
  const statusIcon = todo.completed ? (
    <CheckCircle2 className="w-4 h-4 text-emerald-500 fill-emerald-50 dark:fill-emerald-950/50" />
  ) : (
    <Circle className="w-4 h-4 text-zinc-400" />
  );

  return (
    <div
      className={`group rounded-xl border p-2.5 transition ${
        isArchivedView
          ? 'bg-zinc-50/40 dark:bg-zinc-900/30 border-dashed border-zinc-200 dark:border-zinc-800'
          : todo.completed
            ? 'bg-zinc-50/70 dark:bg-zinc-900/40 border-zinc-200/60 dark:border-zinc-800/60'
            : 'bg-white dark:bg-zinc-900 border-zinc-200 dark:border-zinc-800 shadow-2xs hover:border-indigo-200 dark:hover:border-indigo-800'
      }`}
    >
      <div className="flex items-start gap-2">
        {isArchivedView ? (
          <span className="mt-0.5 flex-shrink-0 text-zinc-400">{statusIcon}</span>
        ) : (
          <button
            type="button"
            onClick={onToggle}
            className="mt-0.5 flex-shrink-0 text-zinc-400 hover:text-indigo-600 dark:hover:text-indigo-400 transition"
            title={todo.completed ? 'Mark incomplete' : 'Mark complete'}
          >
            {statusIcon}
          </button>
        )}

        <p
          className={`flex-1 min-w-0 text-xs leading-relaxed break-words ${
            todo.completed
              ? 'line-through text-zinc-400 dark:text-zinc-500'
              : 'text-zinc-800 dark:text-zinc-200'
          }`}
        >
          {todo.text}
        </p>

        {isArchivedView ? (
          onRestore && (
            <button
              type="button"
              onClick={onRestore}
              className="p-0.5 rounded-md text-zinc-400 hover:text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 transition flex-shrink-0"
              title="Restore task"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          )
        ) : (
          <div className="flex items-center gap-0.5 flex-shrink-0">
            {onArchive && (
              <button
                type="button"
                onClick={onArchive}
                className="p-0.5 rounded-md text-zinc-400 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 transition sm:opacity-0 sm:group-hover:opacity-100"
                title="Archive task"
              >
                <Archive className="w-3 h-3" />
              </button>
            )}
            <button
              type="button"
              onClick={onDelete}
              className="opacity-0 group-hover:opacity-100 p-0.5 rounded-md text-zinc-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 transition"
              title="Delete task"
            >
              <Trash2 className="w-3 h-3" />
            </button>
          </div>
        )}
      </div>

      <div className="mt-2 pl-6 flex items-center gap-1.5 flex-wrap">
        {isArchivedView && (
          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[0.625rem] font-mono text-amber-600 bg-amber-50 dark:text-amber-400 dark:bg-amber-950/40">
            <Archive className="w-2.5 h-2.5" />
            Archived
          </span>
        )}
        {todo.folder_name && (
          <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[0.625rem] font-medium bg-zinc-100 dark:bg-zinc-800 text-zinc-500 dark:text-zinc-400 max-w-[150px]">
            <FolderIcon className="w-2.5 h-2.5 flex-shrink-0" />
            <span className="truncate">{todo.folder_name}</span>
          </span>
        )}

        {todo.source === 'doc_checklist' && todo.document_title && onNavigateDoc && (
          <button
            type="button"
            onClick={onNavigateDoc}
            className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-md text-[0.625rem] font-medium bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800/60 hover:bg-indigo-100 transition max-w-[170px]"
            title="Open originating document in Docs editor"
          >
            <FileText className="w-2.5 h-2.5 flex-shrink-0" />
            <span className="truncate">{todo.document_title}</span>
          </button>
        )}

        {todo.source === 'standalone' && (
          <span className="inline-flex items-center px-1.5 py-0.5 rounded text-[0.625rem] font-mono text-zinc-400 bg-zinc-100 dark:bg-zinc-800">
            Standalone
          </span>
        )}
      </div>
    </div>
  );
};

