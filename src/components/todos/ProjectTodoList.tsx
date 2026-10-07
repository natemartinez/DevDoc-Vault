import React, { useState, useMemo } from 'react';
import {
  CheckSquare,
  Square,
  Plus,
  Trash2,
  Folder as FolderIcon,
  FileText,
  CheckCircle2,
  Circle,
  Filter,
  Sparkles,
  ArrowRight,
  ChevronDown,
  ChevronRight,
  TrendingUp,
  FolderPlus,
} from 'lucide-react';
import type {
  Folder,
  Project,
  DocumentWithParsedFrontmatter,
  TodoItem,
} from '@/types/vault';

interface ProjectTodoListProps {
  project: Project;
  folders: Folder[];
  documents: DocumentWithParsedFrontmatter[];
  todos: TodoItem[];
  selectedFolderId: string | 'all' | 'root';
  onSelectFolder: (folderId: string | 'all' | 'root') => void;
  onToggleTodo: (todo: TodoItem) => Promise<void>;
  onCreateTodo: (input: {
    text: string;
    folder_id?: string | null;
    document_id?: string | null;
  }) => Promise<void>;
  onDeleteTodo: (todo: TodoItem) => Promise<void>;
  onNavigateToDoc: (docId: string) => void;
  onOpenCreateFolderModal?: () => void;
}

export const ProjectTodoList: React.FC<ProjectTodoListProps> = ({
  project,
  folders,
  documents,
  todos,
  selectedFolderId,
  onSelectFolder,
  onToggleTodo,
  onCreateTodo,
  onDeleteTodo,
  onNavigateToDoc,
  onOpenCreateFolderModal,
}) => {
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'completed'>('all');
  const [newQuickTaskText, setNewQuickTaskText] = useState('');
  const [quickTaskFolderId, setQuickTaskFolderId] = useState<string>('');
  const [folderInputValues, setFolderInputValues] = useState<Record<string, string>>({});
  const [collapsedSections, setCollapsedSections] = useState<Record<string, boolean>>({});

  // Filter tasks based on selected folder/scope
  const scopedTodos = useMemo(() => {
    if (selectedFolderId === 'all') return todos;
    if (selectedFolderId === 'root') return todos.filter((t) => !t.folder_id);
    return todos.filter((t) => t.folder_id === selectedFolderId);
  }, [todos, selectedFolderId]);

  // Further filter by status (All, Active, Completed)
  const filteredTodos = useMemo(() => {
    if (statusFilter === 'active') return scopedTodos.filter((t) => !t.completed);
    if (statusFilter === 'completed') return scopedTodos.filter((t) => t.completed);
    return scopedTodos;
  }, [scopedTodos, statusFilter]);

  // Overall metrics
  const totalCount = todos.length;
  const completedCount = todos.filter((t) => t.completed).length;
  const activeCount = totalCount - completedCount;
  const completionPercentage = totalCount > 0 ? Math.round((completedCount / totalCount) * 100) : 0;

  // Group filtered todos by Folder / Component
  const groupedByFolder = useMemo(() => {
    const groups: {
      folderId: string | null;
      folderName: string;
      todos: TodoItem[];
    }[] = [];

    // Folder groups
    folders.forEach((folder) => {
      const folderTodos = filteredTodos.filter((t) => t.folder_id === folder.id);
      if (folderTodos.length > 0 || selectedFolderId === folder.id || selectedFolderId === 'all') {
        groups.push({
          folderId: folder.id,
          folderName: folder.name,
          todos: folderTodos,
        });
      }
    });

    // Unfiled / Root group
    const rootTodos = filteredTodos.filter((t) => !t.folder_id);
    if (rootTodos.length > 0 || selectedFolderId === 'root' || (selectedFolderId === 'all' && folders.length === 0)) {
      groups.push({
        folderId: null,
        folderName: 'Unfiled & Project Tasks',
        todos: rootTodos,
      });
    }

    return groups;
  }, [folders, filteredTodos, selectedFolderId]);

  const handleToggleSection = (id: string) => {
    setCollapsedSections((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handleQuickAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newQuickTaskText.trim()) return;

    await onCreateTodo({
      text: newQuickTaskText.trim(),
      folder_id: quickTaskFolderId || (selectedFolderId !== 'all' && selectedFolderId !== 'root' ? selectedFolderId : null),
    });

    setNewQuickTaskText('');
  };

  const handleFolderInlineAdd = async (folderId: string | null, text: string) => {
    if (!text.trim()) return;
    await onCreateTodo({
      text: text.trim(),
      folder_id: folderId,
    });
    setFolderInputValues((prev) => ({ ...prev, [folderId || 'root']: '' }));
  };

  return (
    <div className="flex-1 overflow-y-auto bg-zinc-50/50 dark:bg-zinc-950">
      <div className="w-full max-w-6xl xl:max-w-7xl 2xl:max-w-[1440px] mx-auto py-5 px-3 sm:px-6 space-y-5">
        
        {/* Top Controls & Metrics Card */}
        <div className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 shadow-2xs space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            {/* Filter Pills */}
            <div className="flex items-center gap-1.5 bg-zinc-100 dark:bg-zinc-800 p-1 rounded-xl text-xs font-semibold self-start sm:self-auto">
              <button
                type="button"
                onClick={() => setStatusFilter('all')}
                className={`px-3 py-1 rounded-lg transition ${
                  statusFilter === 'all'
                    ? 'bg-white dark:bg-zinc-900 text-indigo-600 dark:text-indigo-400 shadow-xs'
                    : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
                }`}
              >
                All ({scopedTodos.length})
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
                Active ({scopedTodos.filter((t) => !t.completed).length})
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
                Done ({scopedTodos.filter((t) => t.completed).length})
              </button>
            </div>

            {/* Quick Completion Stats */}
            <div className="flex items-center gap-2 text-xs">
              <TrendingUp className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
              <span className="font-bold text-zinc-800 dark:text-zinc-200">
                {completedCount} of {totalCount} tasks completed
              </span>
              <span className="font-mono font-bold text-indigo-600 dark:text-indigo-400">
                ({completionPercentage}%)
              </span>
            </div>
          </div>

          {/* Progress Bar */}
          <div className="w-full h-2 rounded-full bg-zinc-100 dark:bg-zinc-800 overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-indigo-500 to-emerald-500 rounded-full transition-all duration-300"
              style={{ width: `${completionPercentage}%` }}
            />
          </div>

          {/* Top Quick Add Bar */}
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
        </div>

        {/* Grouped Task List by Folders / Components */}
        {groupedByFolder.length === 0 || scopedTodos.length === 0 ? (
          <div className="p-10 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-center space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-indigo-50 dark:bg-indigo-950/60 border border-indigo-200 dark:border-indigo-800/60 flex items-center justify-center mx-auto text-indigo-600 dark:text-indigo-400">
              <CheckSquare className="w-6 h-6" />
            </div>
            <h3 className="text-base font-bold text-zinc-900 dark:text-white">
              No tasks found in this view
            </h3>
            <p className="text-xs text-zinc-500 dark:text-zinc-400 max-w-md mx-auto">
              Add tasks using the input above, or write checklists (<code className="font-mono text-[11px]">- [ ] task</code>) inside any document. The To-Do page automatically listens to document checklists!
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {groupedByFolder.map((group) => {
              const groupKey = group.folderId || 'root';
              const isCollapsed = collapsedSections[groupKey];
              const folderTotal = group.todos.length;
              const folderDone = group.todos.filter((t) => t.completed).length;

              // Group this folder's todos into:
              // 1. Doc-linked tasks (grouped by doc title)
              // 2. Standalone folder tasks
              const docGroups = new Map<string, TodoItem[]>();
              const standaloneTasks: TodoItem[] = [];

              group.todos.forEach((t) => {
                if (t.source === 'doc_checklist' && t.document_title) {
                  const existing = docGroups.get(t.document_title) || [];
                  existing.push(t);
                  docGroups.set(t.document_title, existing);
                } else {
                  standaloneTasks.push(t);
                }
              });

              return (
                <div
                  key={groupKey}
                  className="rounded-2xl border border-zinc-200/90 dark:border-zinc-800 bg-white dark:bg-zinc-900 overflow-hidden shadow-2xs"
                >
                  {/* Folder Group Header */}
                  <div className="p-3 sm:p-4 bg-zinc-50/70 dark:bg-zinc-900/60 border-b border-zinc-200/80 dark:border-zinc-800 flex items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={() => handleToggleSection(groupKey)}
                      className="flex items-center gap-2 text-left group min-w-0 flex-1"
                    >
                      {isCollapsed ? (
                        <ChevronRight className="w-4 h-4 text-zinc-400 group-hover:text-zinc-600 transition flex-shrink-0" />
                      ) : (
                        <ChevronDown className="w-4 h-4 text-zinc-400 group-hover:text-zinc-600 transition flex-shrink-0" />
                      )}
                      <FolderIcon className="w-4 h-4 text-indigo-600 dark:text-indigo-400 flex-shrink-0" />
                      <h2 className="text-sm font-bold text-zinc-900 dark:text-white truncate">
                        {group.folderName}
                      </h2>
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-zinc-200/80 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400 font-semibold flex-shrink-0">
                        {folderDone}/{folderTotal}
                      </span>
                    </button>
                  </div>

                  {/* Folder Group Body */}
                  {!isCollapsed && (
                    <div className="p-3 sm:p-4 space-y-4">
                      {/* Document Subgroups */}
                      {Array.from(docGroups.entries()).map(([docTitle, docTodos]) => (
                        <div
                          key={docTitle}
                          className="rounded-xl border border-zinc-200/60 dark:border-zinc-800/80 bg-zinc-50/30 dark:bg-zinc-900/30 p-3 space-y-2.5"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                const targetDocId = docTodos[0]?.document_id;
                                if (targetDocId) onNavigateToDoc(targetDocId);
                              }}
                              className="flex items-center gap-1.5 text-xs font-bold text-indigo-600 dark:text-indigo-400 hover:underline min-w-0"
                              title={`Jump to document "${docTitle}" in editor`}
                            >
                              <FileText className="w-3.5 h-3.5 flex-shrink-0" />
                              <span className="truncate">{docTitle}</span>
                              <span className="text-[10px] font-mono font-normal opacity-70">
                                ({docTodos.filter((t) => t.completed).length}/{docTodos.length})
                              </span>
                            </button>
                            <span className="text-[10px] font-mono text-zinc-400 uppercase tracking-wider">
                              Doc Checklist
                            </span>
                          </div>

                          <div className="space-y-1.5">
                            {docTodos.map((todo) => (
                              <TodoRow
                                key={todo.id}
                                todo={todo}
                                onToggle={() => onToggleTodo(todo)}
                                onDelete={() => onDeleteTodo(todo)}
                                onNavigateDoc={() => todo.document_id && onNavigateToDoc(todo.document_id)}
                              />
                            ))}
                          </div>
                        </div>
                      ))}

                      {/* Standalone Tasks in this Folder */}
                      {standaloneTasks.length > 0 && (
                        <div className="space-y-1.5 pt-1">
                          {docGroups.size > 0 && (
                            <h4 className="text-[11px] font-bold uppercase tracking-wider text-zinc-400 px-1">
                              Component Action Items
                            </h4>
                          )}
                          {standaloneTasks.map((todo) => (
                            <TodoRow
                              key={todo.id}
                              todo={todo}
                              onToggle={() => onToggleTodo(todo)}
                              onDelete={() => onDeleteTodo(todo)}
                            />
                          ))}
                        </div>
                      )}

                      {/* Inline quick-add for this folder */}
                      <div className="pt-2">
                        <input
                          type="text"
                          value={folderInputValues[groupKey] || ''}
                          onChange={(e) =>
                            setFolderInputValues((prev) => ({
                              ...prev,
                              [groupKey]: e.target.value,
                            }))
                          }
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              handleFolderInlineAdd(group.folderId, folderInputValues[groupKey] || '');
                            }
                          }}
                          placeholder={`+ Add task to ${group.folderName}... (press Enter)`}
                          className="w-full text-xs px-3 py-1.5 rounded-lg border border-zinc-200/70 dark:border-zinc-800 bg-zinc-50/50 dark:bg-zinc-900/40 text-zinc-800 dark:text-zinc-200 placeholder:text-zinc-400 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                        />
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

// Sub-component for an individual task row
interface TodoRowProps {
  todo: TodoItem;
  onToggle: () => void;
  onDelete: () => void;
  onNavigateDoc?: () => void;
}

const TodoRow: React.FC<TodoRowProps> = ({
  todo,
  onToggle,
  onDelete,
  onNavigateDoc,
}) => {
  return (
    <div className="group flex items-center justify-between gap-3 p-2 rounded-xl hover:bg-zinc-100/70 dark:hover:bg-zinc-800/50 transition">
      <div className="flex items-center gap-2.5 min-w-0 flex-1">
        <button
          type="button"
          onClick={onToggle}
          className="flex-shrink-0 text-zinc-400 hover:text-indigo-600 dark:hover:text-indigo-400 transition"
          title={todo.completed ? 'Mark incomplete' : 'Mark complete'}
        >
          {todo.completed ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-500 fill-emerald-50 dark:fill-emerald-950/50" />
          ) : (
            <Circle className="w-4 h-4 text-zinc-400" />
          )}
        </button>

        <span
          className={`text-xs leading-relaxed transition min-w-0 break-words ${
            todo.completed
              ? 'line-through text-zinc-400 dark:text-zinc-500'
              : 'text-zinc-800 dark:text-zinc-200'
          }`}
        >
          {todo.text}
        </span>
      </div>

      <div className="flex items-center gap-2 flex-shrink-0">
        {todo.source === 'doc_checklist' && onNavigateDoc && (
          <button
            type="button"
            onClick={onNavigateDoc}
            className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-medium bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800/60 hover:bg-indigo-100 transition"
            title="Open originating document in Docs editor"
          >
            <FileText className="w-3 h-3" />
            <span className="truncate max-w-[120px]">{todo.document_title}</span>
          </button>
        )}

        {todo.source === 'standalone' && (
          <span className="hidden sm:inline-flex items-center px-1.5 py-0.5 rounded text-[10px] font-mono text-zinc-400 bg-zinc-100 dark:bg-zinc-800">
            Standalone
          </span>
        )}

        <button
          type="button"
          onClick={onDelete}
          className="opacity-0 group-hover:opacity-100 p-1 rounded-md text-zinc-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 transition"
          title="Delete task"
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};

