import React, { useEffect, useState, useMemo } from 'react';
import {
  FolderGit2,
  Plus,
  Trash2,
  Search,
  BookOpen,
  AlertCircle,
  Clock,
  X,
  PanelLeftClose,
  PanelLeftOpen,
  Menu,
  RefreshCw,
  HardDrive,
  Server,
  Award,
  Edit2,
  Folder as FolderIcon,
  FolderPlus,
  FolderOpen,
  ChevronDown,
  ChevronRight,
  Check,
  ArrowLeft,
  CheckSquare,
  FileText,
} from 'lucide-react';
import {
  fetchProjects,
  createProjectApi,
  renameProjectApi,
  deleteProjectApi,
  fetchFolders,
  createFolderApi,
  renameFolderApi,
  deleteFolderApi,
  fetchDocuments,
  saveDocumentApi,
  deleteDocumentApi,
  fetchDocument,
  getStorageMode,
  fetchTodos,
  createTodoApi,
  updateTodoApi,
  deleteTodoApi,
  fetchArchives,
  createArchiveApi,
  createArchivesApi,
  deleteArchiveApi,
} from './lib/api';
import { DocumentEditor } from './components/DocumentEditor';
import { ProjectOverview } from './components/ProjectOverview';
import { ProjectTodoList } from './components/todos/ProjectTodoList';
import { SyncModal } from './components/SyncModal';
import {
  type Project,
  type Folder,
  type DocumentWithParsedFrontmatter,
  type UpsertDocumentInput,
  type LifecycleStage,
  type ProjectCategory,
  type TodoItem,
  type ArchiveRecord,
  type CreateArchiveInput,
  LIFECYCLE_STAGES,
  LIFECYCLE_STAGE_CONFIG,
} from '@/types/vault';
import {
  extractTodosFromDocuments,
  patchDocumentChecklist,
  removeTaskFromDocument,
  getChecklistArchiveTarget,
  isTodoArchived,
} from './lib/todoSync';

export default function App() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState<string>('');
  const [currentPage, setCurrentPage] = useState<'projects' | 'documents'>('projects');
  const [folders, setFolders] = useState<Folder[]>([]);
  const [collapsedFolders, setCollapsedFolders] = useState<Record<string, boolean>>({});
  const [collapsedStages, setCollapsedStages] = useState<Record<string, boolean>>({});
  const [documents, setDocuments] = useState<DocumentWithParsedFrontmatter[]>([]);
  const [selectedDocId, setSelectedDocId] = useState<string | null>(null);
  const [selectedDocument, setSelectedDocument] = useState<DocumentWithParsedFrontmatter | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [isCreatingDoc, setIsCreatingDoc] = useState(false);
  const [isOverviewActive, setIsOverviewActive] = useState(true);
  const [pendingStage, setPendingStage] = useState<LifecycleStage | undefined>(undefined);
  const [targetFolderId, setTargetFolderId] = useState<string | null>(null);

  // Standalone and Project To-Do State
  const [projectSection, setProjectSection] = useState<'docs' | 'todos'>('docs');
  const [standaloneTodos, setStandaloneTodos] = useState<TodoItem[]>([]);
  const [archives, setArchives] = useState<ArchiveRecord[]>([]);
  const [selectedTodoFolderId, setSelectedTodoFolderId] = useState<string | 'all' | 'root'>('all');

  // Project Modals State
  const [showNewProjectModal, setShowNewProjectModal] = useState(false);
  const [newProjectName, setNewProjectName] = useState('');
  const [newProjectDescription, setNewProjectDescription] = useState('');
  const [newProjectCategory, setNewProjectCategory] = useState<ProjectCategory>('active');
  const [showRenameProjectModal, setShowRenameProjectModal] = useState(false);
  const [projectToRename, setProjectToRename] = useState<Project | null>(null);
  const [renameProjectName, setRenameProjectName] = useState('');
  const [renameProjectDescription, setRenameProjectDescription] = useState('');
  const [renameProjectCategory, setRenameProjectCategory] = useState<ProjectCategory>('active');
  const [showDeleteProjectModal, setShowDeleteProjectModal] = useState(false);
  const [projectToDelete, setProjectToDelete] = useState<Project | null>(null);
  const [isDeletingProject, setIsDeletingProject] = useState(false);
  const [isRenamingProject, setIsRenamingProject] = useState(false);

  // Folder Modals State
  const [showCreateFolderModal, setShowCreateFolderModal] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [newFolderStage, setNewFolderStage] = useState<LifecycleStage>('architecture');
  const [showRenameFolderModal, setShowRenameFolderModal] = useState(false);
  const [folderToRename, setFolderToRename] = useState<Folder | null>(null);
  const [renameFolderName, setRenameFolderName] = useState('');
  const [renameFolderStage, setRenameFolderStage] = useState<LifecycleStage>('architecture');
  const [isRenamingFolder, setIsRenamingFolder] = useState(false);
  const [showDeleteFolderModal, setShowDeleteFolderModal] = useState(false);
  const [folderToDelete, setFolderToDelete] = useState<Folder | null>(null);
  const [isDeletingFolder, setIsDeletingFolder] = useState(false);

  const [error, setError] = useState<string | null>(null);
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [isMobileDrawerOpen, setIsMobileDrawerOpen] = useState(false);
  const [showSyncModal, setShowSyncModal] = useState(false);
  const [activeStorageMode, setActiveStorageMode] = useState<'server' | 'local'>('server');

  // Load projects on startup
  useEffect(() => {
    loadProjects();
  }, []);

  const loadProjects = async () => {
    try {
      setLoading(true);
      setError(null);
      setActiveStorageMode(getStorageMode());
      const projs = await fetchProjects();
      setProjects(projs);
      if (projs.length > 0) {
        if (!selectedProjectId || !projs.some((p) => p.id === selectedProjectId)) {
          setSelectedProjectId(projs[0].id);
          setIsOverviewActive(true);
        }
      } else {
        setSelectedProjectId('');
        setSelectedDocId(null);
        setSelectedDocument(null);
        setDocuments([]);
        setFolders([]);
        setStandaloneTodos([]);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to load projects');
    } finally {
      setLoading(false);
    }
  };

  // Load documents, folders, and todos when selected project changes
  useEffect(() => {
    if (!selectedProjectId) return;
    loadDocuments(selectedProjectId);
    loadFolders(selectedProjectId);
    loadTodos(selectedProjectId);
    loadArchives(selectedProjectId);
  }, [selectedProjectId]);

  const loadTodos = async (projectId: string) => {
    try {
      const items = await fetchTodos(projectId);
      setStandaloneTodos(items);
    } catch (err: unknown) {
      console.warn('Failed to load standalone todos:', err);
    }
  };

  const loadArchives = async (projectId: string) => {
    try {
      const items = await fetchArchives(projectId);
      setArchives(items);
    } catch (err: unknown) {
      console.warn('Failed to load archives:', err);
    }
  };

  const loadFolders = async (projectId: string) => {
    try {
      const fList = await fetchFolders(projectId);
      setFolders(fList);
    } catch (err: unknown) {
      console.warn('Failed to load folders:', err);
    }
  };

  const loadDocuments = async (projectId: string) => {
    try {
      setError(null);
      const docs = await fetchDocuments(projectId);
      setDocuments(docs);

      // If a document was already selected in this project, refresh it
      if (selectedDocId) {
        const currentStillExists = docs.find((d) => d.id === selectedDocId);
        if (currentStillExists) {
          const detailed = await fetchDocument(selectedDocId);
          setSelectedDocument(detailed);
        } else {
          setSelectedDocId(null);
          setSelectedDocument(null);
          setIsOverviewActive(true);
        }
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to load documents');
    }
  };

  // Handle document selection
  const handleSelectDoc = async (id: string) => {
    try {
      setCurrentPage('documents');
      setIsOverviewActive(false);
      setIsCreatingDoc(false);
      setSelectedDocId(id);
      setIsMobileDrawerOpen(false);
      const detailed = await fetchDocument(id);
      setSelectedDocument(detailed);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to load document details');
    }
  };

  // Switch to Project Overview Dashboard
  const handleSelectOverview = () => {
    setIsOverviewActive(true);
    setIsCreatingDoc(false);
    setSelectedDocId(null);
    setSelectedDocument(null);
    setIsMobileDrawerOpen(false);
  };

  // Derived checklist todos extracted reactively from documents
  const docTodos = useMemo(() => {
    return extractTodosFromDocuments(documents, folders);
  }, [documents, folders]);

  // Combined project todos (doc checklist items + standalone tasks)
  const allProjectTodos = useMemo(() => {
    return [...docTodos, ...standaloneTodos];
  }, [docTodos, standaloneTodos]);

  const activeProjectTodos = useMemo(() => {
    return allProjectTodos.filter((todo) => !isTodoArchived(todo, archives));
  }, [allProjectTodos, archives]);

  // Toggle todo completion
  const handleToggleTodo = async (todo: TodoItem) => {
    if (todo.source === 'doc_checklist' && todo.document_id) {
      const targetDoc = documents.find((d) => d.id === todo.document_id);
      if (!targetDoc) return;

      const newCompleted = !todo.completed;
      const patchedContent = patchDocumentChecklist(
        targetDoc.content_md,
        todo.line_index,
        todo.text,
        newCompleted
      );

      await handleSaveDocument({
        id: targetDoc.id,
        project_id: targetDoc.project_id,
        folder_id: targetDoc.folder_id,
        title: targetDoc.title,
        stage: targetDoc.stage,
        archetype: targetDoc.archetype,
        content_md: patchedContent,
      });
    } else {
      try {
        await updateTodoApi({
          id: todo.id,
          completed: !todo.completed,
        });
        setStandaloneTodos((prev) =>
          prev.map((t) => (t.id === todo.id ? { ...t, completed: !todo.completed } : t))
        );
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : 'Failed to update task');
      }
    }
  };

  // Create standalone todo
  const handleCreateTodo = async (input: {
    text: string;
    folder_id?: string | null;
    document_id?: string | null;
  }) => {
    if (!selectedProjectId) return;
    try {
      const created = await createTodoApi({
        project_id: selectedProjectId,
        folder_id: input.folder_id,
        document_id: input.document_id,
        text: input.text,
      });
      setStandaloneTodos((prev) => [created, ...prev]);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to create task');
    }
  };

  // Delete todo
  const handleDeleteTodo = async (todo: TodoItem) => {
    if (todo.source === 'doc_checklist' && todo.document_id) {
      const targetDoc = documents.find((d) => d.id === todo.document_id);
      if (!targetDoc) return;

      const updatedContent = removeTaskFromDocument(
        targetDoc.content_md,
        todo.line_index,
        todo.text
      );

      await handleSaveDocument({
        id: targetDoc.id,
        project_id: targetDoc.project_id,
        folder_id: targetDoc.folder_id,
        title: targetDoc.title,
        stage: targetDoc.stage,
        archetype: targetDoc.archetype,
        content_md: updatedContent,
      });
    } else {
      try {
        await deleteTodoApi(todo.id);
        setStandaloneTodos((prev) => prev.filter((t) => t.id !== todo.id));
      } catch (err: unknown) {
        setError(err instanceof Error ? err.message : 'Failed to delete task');
      }
    }

    const relatedArchives = archives.filter(
      (archive) => archive.scope === 'task' && archive.target_id === todo.id
    );
    for (const archive of relatedArchives) {
      await deleteArchiveApi(archive.id);
    }
    if (relatedArchives.length > 0) {
      setArchives((prev) =>
        prev.filter(
          (archive) => !(archive.scope === 'task' && archive.target_id === todo.id)
        )
      );
    }
  };

  const mergeArchives = (incoming: ArchiveRecord[]) => {
    setArchives((prev) => {
      const map = new Map(prev.map((archive) => [`${archive.scope}:${archive.target_id}`, archive]));
      for (const archive of incoming) {
        map.set(`${archive.scope}:${archive.target_id}`, archive);
      }
      return Array.from(map.values()).sort((a, b) =>
        b.archived_at.localeCompare(a.archived_at)
      );
    });
  };

  const handleArchiveTodo = async (todo: TodoItem) => {
    if (!selectedProjectId) return;
    try {
      const archive = await createArchiveApi({
        project_id: selectedProjectId,
        document_id: todo.document_id || null,
        folder_id: todo.folder_id || null,
        section_title: todo.section_title,
        scope: 'task',
        target_id: todo.id,
        text: todo.text,
      });
      mergeArchives([archive]);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to archive task');
    }
  };

  const handleArchiveCompleted = async (items: TodoItem[]) => {
    if (!selectedProjectId || items.length === 0) return;
    try {
      const archives = await createArchivesApi(
        items.map((todo) => ({
          project_id: selectedProjectId,
          document_id: todo.document_id || null,
          folder_id: todo.folder_id || null,
          section_title: todo.section_title,
          scope: 'task' as const,
          target_id: todo.id,
          text: todo.text,
        }))
      );
      mergeArchives(archives);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to archive completed tasks');
    }
  };

  const handleArchiveChecklist = async (items: TodoItem[]) => {
    if (!selectedProjectId) return;
    const byTarget = new Map<string, CreateArchiveInput>();

    for (const todo of items) {
      if (todo.source !== 'doc_checklist' || !todo.document_id) continue;
      const targetId = getChecklistArchiveTarget(todo.document_id, todo.section_title);
      if (byTarget.has(targetId)) continue;
      byTarget.set(targetId, {
        project_id: selectedProjectId,
        document_id: todo.document_id,
        folder_id: todo.folder_id || null,
        section_title: todo.section_title,
        scope: 'checklist',
        target_id: targetId,
      });
    }

    if (byTarget.size === 0) return;

    try {
      const archives = await createArchivesApi(Array.from(byTarget.values()));
      mergeArchives(archives);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to archive checklist');
    }
  };

  const handleRestoreArchive = async (archive: ArchiveRecord) => {
    try {
      await deleteArchiveApi(archive.id);
      setArchives((prev) => prev.filter((item) => item.id !== archive.id));
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to restore archive');
    }
  };

  const handleNavigateToDocFromTodo = (docId: string) => {
    setProjectSection('docs');
    handleSelectDoc(docId);
  };

  // Create Project
  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newProjectName.trim()) return;
    try {
      const proj = await createProjectApi({
        name: newProjectName.trim(),
        description: newProjectDescription.trim(),
        category: newProjectCategory,
      });
      setProjects((prev) => [proj, ...prev]);
      setSelectedProjectId(proj.id);
      setSelectedDocId(null);
      setSelectedDocument(null);
      setIsCreatingDoc(false);
      setIsOverviewActive(true);
      setCurrentPage('projects');
      setNewProjectName('');
      setNewProjectDescription('');
      setNewProjectCategory('active');
      setShowNewProjectModal(false);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to create project');
    }
  };

  // Open Rename Project Modal
  const handleOpenRenameProject = (proj: Project, e?: React.MouseEvent) => {
    e?.stopPropagation();
    setProjectToRename(proj);
    setRenameProjectName(proj.name);
    setRenameProjectDescription(proj.description || '');
    setRenameProjectCategory(proj.category || 'active');
    setShowRenameProjectModal(true);
  };

  // Submit Rename Project
  const handleRenameProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!projectToRename || !renameProjectName.trim()) return;
    try {
      setIsRenamingProject(true);
      const updated = await renameProjectApi(
        projectToRename.id,
        renameProjectName.trim(),
        renameProjectDescription.trim(),
        renameProjectCategory
      );
      setProjects((prev) => prev.map((p) => (p.id === updated.id ? updated : p)));
      setShowRenameProjectModal(false);
      setProjectToRename(null);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to rename project');
    } finally {
      setIsRenamingProject(false);
    }
  };

  // Open Delete Project Modal
  const handleOpenDeleteProject = (proj: Project, e?: React.MouseEvent) => {
    e?.stopPropagation();
    setProjectToDelete(proj);
    setShowDeleteProjectModal(true);
  };

  // ==========================================
  // Folder Handlers
  // ==========================================

  const handleToggleFolderCollapse = (folderId: string, e?: React.MouseEvent) => {
    e?.stopPropagation();
    setCollapsedFolders((prev) => ({
      ...prev,
      [folderId]: !prev[folderId],
    }));
  };

  const handleToggleStageCollapse = (stage: LifecycleStage, e?: React.MouseEvent) => {
    e?.stopPropagation();
    setCollapsedStages((prev) => ({
      ...prev,
      [stage]: !prev[stage],
    }));
  };

  const handleCreateFolder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFolderName.trim() || !selectedProjectId) return;
    try {
      const created = await createFolderApi({
        project_id: selectedProjectId,
        name: newFolderName.trim(),
        stage: newFolderStage,
      });
      setFolders((prev) =>
        [...prev, created].sort((a, b) => {
          const aStage = a.stage || 'architecture';
          const bStage = b.stage || 'architecture';
          return aStage === bStage ? a.name.localeCompare(b.name) : aStage.localeCompare(bStage);
        })
      );
      setNewFolderName('');
      setNewFolderStage('architecture');
      setShowCreateFolderModal(false);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to create folder');
    }
  };

  const handleOpenRenameFolder = (folder: Folder, e?: React.MouseEvent) => {
    e?.stopPropagation();
    setFolderToRename(folder);
    setRenameFolderName(folder.name);
    setRenameFolderStage(folder.stage || 'architecture');
    setShowRenameFolderModal(true);
  };

  const handleRenameFolder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!folderToRename || !renameFolderName.trim()) return;
    try {
      setIsRenamingFolder(true);
      const updated = await renameFolderApi(
        folderToRename.id,
        renameFolderName.trim(),
        renameFolderStage
      );
      setFolders((prev) => prev.map((f) => (f.id === updated.id ? updated : f)));
      setShowRenameFolderModal(false);
      setFolderToRename(null);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to update folder');
    } finally {
      setIsRenamingFolder(false);
    }
  };

  const handleOpenDeleteFolder = (folder: Folder, e?: React.MouseEvent) => {
    e?.stopPropagation();
    setFolderToDelete(folder);
    setShowDeleteFolderModal(true);
  };

  const handleDeleteFolder = async () => {
    if (!folderToDelete) return;
    try {
      setIsDeletingFolder(true);
      await deleteFolderApi(folderToDelete.id);
      setFolders((prev) => prev.filter((f) => f.id !== folderToDelete.id));
      setShowDeleteFolderModal(false);
      setFolderToDelete(null);
      // Reload documents because documents inside this folder were safely unlinked to null
      await loadDocuments(selectedProjectId);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to delete folder');
    } finally {
      setIsDeletingFolder(false);
    }
  };

  // Confirm Delete Project
  const handleDeleteProject = async () => {
    if (!projectToDelete) return;
    try {
      setIsDeletingProject(true);
      const targetId = projectToDelete.id;
      await deleteProjectApi(targetId);
      setArchives((prev) => prev.filter((archive) => archive.project_id !== targetId));

      const remaining = projects.filter((p) => p.id !== targetId);
      setProjects(remaining);
      setShowDeleteProjectModal(false);
      setProjectToDelete(null);

      if (selectedProjectId === targetId) {
        if (remaining.length > 0) {
          setSelectedProjectId(remaining[0].id);
          setSelectedDocId(null);
          setSelectedDocument(null);
          setIsCreatingDoc(false);
          setIsOverviewActive(true);
        } else {
          setSelectedProjectId('');
          setSelectedDocId(null);
          setSelectedDocument(null);
          setDocuments([]);
          setFolders([]);
          setIsCreatingDoc(false);
          setIsOverviewActive(false);
        }
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to delete project');
    } finally {
      setIsDeletingProject(false);
    }
  };

  // Save Document
  const handleSaveDocument = async (input: UpsertDocumentInput) => {
    try {
      const saved = await saveDocumentApi(input);
      await loadDocuments(selectedProjectId);
      setSelectedDocId(saved.id);
      setSelectedDocument(saved);
      setIsCreatingDoc(false);
      setTargetFolderId(null);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to save document');
    }
  };

  // Delete Document
  const handleDeleteDoc = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!confirm('Are you sure you want to delete this document?')) return;
    try {
      await deleteDocumentApi(id);
      if (selectedDocId === id) {
        setSelectedDocId(null);
        setSelectedDocument(null);
        setIsOverviewActive(true);
      }
      setArchives((prev) => prev.filter((archive) => archive.document_id !== id));
      await loadDocuments(selectedProjectId);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to delete document');
    }
  };

  // Start new document creation (blank or template, optional folderId)
  const handleStartNewDoc = (folderId?: string | null, stage?: LifecycleStage) => {
    setCurrentPage('documents');
    setIsOverviewActive(false);
    setSelectedDocId(null);
    setSelectedDocument(null);
    setPendingStage(stage);
    setTargetFolderId(folderId ?? null);
    setIsCreatingDoc(true);
    setIsMobileDrawerOpen(false);
  };

  // Start new document with a specific Lifecycle stage
  const handleCreateDocWithStage = (stage: LifecycleStage) => {
    setCurrentPage('documents');
    setIsOverviewActive(false);
    setSelectedDocId(null);
    setSelectedDocument(null);
    setPendingStage(stage);
    setTargetFolderId(null);
    setIsCreatingDoc(true);
    setIsMobileDrawerOpen(false);
  };

  // Filter documents by search query (including #tag)
  const filteredDocuments = documents.filter((doc) => {
    const q = searchQuery.toLowerCase().trim();
    if (!q) return true;

    const cleanQ = q.startsWith('#') ? q.slice(1).trim() : q;
    return (
      doc.title.toLowerCase().includes(q) ||
      doc.content_md.toLowerCase().includes(q) ||
      doc.archetype.toLowerCase().includes(q) ||
      (doc.frontmatter?.tags || []).some(
        (t) => t.toLowerCase().includes(cleanQ) || t.toLowerCase().includes(q)
      )
    );
  });

  const activeProject = projects.find((p) => p.id === selectedProjectId);

  const renderDocCard = (doc: DocumentWithParsedFrontmatter) => {
    const isSelected = selectedDocId === doc.id && !isCreatingDoc && !isOverviewActive;
    return (
      <div
        key={doc.id}
        onClick={() => handleSelectDoc(doc.id)}
        className={`group relative p-2.5 rounded-lg cursor-pointer transition ${
          isSelected
            ? 'bg-indigo-50/80 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800/60 shadow-2xs'
            : 'hover:bg-zinc-50 dark:hover:bg-zinc-800/50 border border-transparent'
        }`}
      >
        <div className="flex items-start justify-between gap-1.5">
          <h4
            className={`text-xs leading-snug line-clamp-2 ${
              isSelected
                ? 'text-indigo-900 dark:text-indigo-200 font-semibold'
                : 'text-zinc-800 dark:text-zinc-200 font-medium'
            }`}
          >
            {doc.title || 'Untitled Document'}
          </h4>
          <button
            type="button"
            onClick={(e) => handleDeleteDoc(doc.id, e)}
            className="opacity-0 group-hover:opacity-100 p-1 text-zinc-400 hover:text-rose-600 transition flex-shrink-0"
            title="Delete document"
          >
            <Trash2 className="w-3 h-3" />
          </button>
        </div>

        <div className="flex items-center gap-1.5 mt-2 text-[0.625rem] text-zinc-400">
          <Clock className="w-3 h-3 text-zinc-400 flex-shrink-0" />
          <span>{new Date(doc.updated_at).toLocaleDateString()}</span>
          <span className="text-zinc-300 dark:text-zinc-700">•</span>
          <span className="capitalize truncate">{doc.archetype.replace(/_/g, ' ')}</span>
        </div>

        {/* Frontmatter Tags preview */}
        {doc.frontmatter?.tags && doc.frontmatter.tags.length > 0 && (
          <div className="flex flex-wrap gap-1 mt-1.5">
            {doc.frontmatter.tags.slice(0, 3).map((tag) => (
              <button
                key={tag}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setSearchQuery(`#${tag}`);
                }}
                className="px-1.5 py-0.2 rounded bg-zinc-100 dark:bg-zinc-800/90 hover:bg-indigo-50 dark:hover:bg-indigo-950/50 hover:text-indigo-600 dark:hover:text-indigo-400 text-zinc-500 dark:text-zinc-400 text-[0.5625rem] font-mono transition"
                title={`Filter by tag #${tag}`}
              >
                #{tag}
              </button>
            ))}
            {doc.frontmatter.tags.length > 3 && (
              <span className="text-[0.5625rem] text-zinc-400 self-center">
                +{doc.frontmatter.tags.length - 3}
              </span>
            )}
          </div>
        )}
      </div>
    );
  };

  const renderDocTreeItem = (doc: DocumentWithParsedFrontmatter) => {
    const isSelected = selectedDocId === doc.id && !isCreatingDoc && !isOverviewActive;
    return (
      <div
        key={doc.id}
        onClick={() => handleSelectDoc(doc.id)}
        className={`group flex items-center gap-2 px-2 py-1.5 rounded-md cursor-pointer transition ${
          isSelected
            ? 'bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300'
            : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800/70 hover:text-zinc-900 dark:hover:text-zinc-200'
        }`}
        title={doc.title}
      >
        <FileText
          className={`w-3.5 h-3.5 flex-shrink-0 ${
            isSelected ? 'text-indigo-600 dark:text-indigo-400' : 'text-zinc-400'
          }`}
        />
        <span
          className={`truncate flex-1 text-xs ${
            isSelected ? 'font-semibold' : 'font-medium'
          }`}
        >
          {doc.title || 'Untitled Document'}
        </span>
        <button
          type="button"
          onClick={(e) => handleDeleteDoc(doc.id, e)}
          className="opacity-0 group-hover:opacity-100 p-0.5 text-zinc-400 hover:text-rose-600 transition flex-shrink-0"
          title="Delete document"
        >
          <Trash2 className="w-3 h-3" />
        </button>
      </div>
    );
  };

  const renderFolderTreeNode = (
    folder: Folder,
    folderDocs: DocumentWithParsedFrontmatter[]
  ) => {
    const isCollapsed = collapsedFolders[folder.id];

    return (
      <div key={folder.id}>
        <div className="group flex items-center rounded-md hover:bg-zinc-100 dark:hover:bg-zinc-800/70 transition">
          <button
            type="button"
            onClick={(e) => handleToggleFolderCollapse(folder.id, e)}
            className="flex items-center gap-1.5 min-w-0 flex-1 px-2 py-1.5 text-left text-xs font-medium text-zinc-700 dark:text-zinc-300"
          >
            {isCollapsed ? (
              <ChevronRight className="w-3.5 h-3.5 text-zinc-400 flex-shrink-0" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5 text-zinc-400 flex-shrink-0" />
            )}
            {isCollapsed ? (
              <FolderIcon className="w-3.5 h-3.5 text-amber-500 dark:text-amber-400 flex-shrink-0" />
            ) : (
              <FolderOpen className="w-3.5 h-3.5 text-amber-500 dark:text-amber-400 flex-shrink-0" />
            )}
            <span className="truncate">{folder.name}</span>
            <span className="ml-1 text-[0.625rem] font-mono px-1.5 py-0.2 rounded-full bg-zinc-200/70 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400 flex-shrink-0">
              {folderDocs.length}
            </span>
          </button>

          <div className="flex items-center gap-0.5 pr-1 opacity-0 group-hover:opacity-100 transition flex-shrink-0">
            <button
              type="button"
              onClick={() => handleStartNewDoc(folder.id, folder.stage || 'architecture')}
              className="p-1 rounded hover:bg-zinc-200 dark:hover:bg-zinc-700 text-zinc-400 hover:text-indigo-600 dark:hover:text-indigo-400 transition"
              title={`Add document to ${folder.name}`}
            >
              <Plus className="w-3 h-3" />
            </button>
            <button
              type="button"
              onClick={(e) => handleOpenRenameFolder(folder, e)}
              className="p-1 rounded hover:bg-zinc-200 dark:hover:bg-zinc-700 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 transition"
              title={`Edit ${folder.name}`}
            >
              <Edit2 className="w-3 h-3" />
            </button>
            <button
              type="button"
              onClick={(e) => handleOpenDeleteFolder(folder, e)}
              className="p-1 rounded hover:bg-red-100 dark:hover:bg-red-950/60 text-zinc-400 hover:text-red-600 dark:hover:text-red-400 transition"
              title={`Delete ${folder.name}`}
            >
              <Trash2 className="w-3 h-3" />
            </button>
          </div>
        </div>

        {!isCollapsed && folderDocs.length > 0 && (
          <div className="ml-3 pl-2 border-l border-zinc-200 dark:border-zinc-800 space-y-0.5 py-0.5">
            {folderDocs.map(renderDocTreeItem)}
          </div>
        )}
      </div>
    );
  };

  // Dedicated projects sidebar listing all projects (used in Projects page mode)
  const renderProjectsSidebar = (isMobile: boolean = false) => (
    <div className="flex flex-col h-full flex-shrink-0 w-full">
      {/* Top Header Row with Projects title & New Project button */}
      <div className="px-3 py-2.5 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between flex-shrink-0 bg-zinc-50/50 dark:bg-zinc-900/50">
        <div className="flex items-center gap-2">
          <FolderGit2 className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
          <span className="text-xs font-bold uppercase tracking-wider text-zinc-700 dark:text-zinc-300">
            Projects ({projects.length})
          </span>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setShowNewProjectModal(true)}
            className="flex items-center gap-1 px-2 py-0.5 rounded bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 text-[0.6875rem] font-medium hover:bg-indigo-100 dark:hover:bg-indigo-900/50 transition"
            title="Create New Project"
            id="create-project-btn"
          >
            <Plus className="w-3 h-3" />
            <span>New</span>
          </button>

          {isMobile ? (
            <button
              type="button"
              onClick={() => setIsMobileDrawerOpen(false)}
              className="p-1 rounded-lg text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition ml-1"
              title="Close menu"
            >
              <X className="w-4 h-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setIsSidebarOpen(false)}
              className="p-1 rounded-lg text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition ml-1"
              title="Collapse sidebar"
              id="collapse-sidebar-btn"
            >
              <PanelLeftClose className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Projects List - Full height, clean list with NO category filter pills */}
      <div className="flex-1 overflow-y-auto p-2 space-y-1">
        {projects.length === 0 ? (
          <div className="p-4 text-center text-xs text-zinc-400 bg-zinc-50 dark:bg-zinc-900/40 rounded-xl border border-dashed border-zinc-200 dark:border-zinc-800 space-y-2 mt-2">
            <p className="font-medium text-zinc-500 dark:text-zinc-400">No projects yet</p>
            <button
              type="button"
              onClick={() => setShowNewProjectModal(true)}
              className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-indigo-600 text-white hover:bg-indigo-700 transition"
            >
              + Create First Project
            </button>
          </div>
        ) : (
          projects.map((proj) => {
            const isSelected = selectedProjectId === proj.id;
            const cat = proj.category || 'active';
            return (
              <div
                key={proj.id}
                className={`group w-full flex items-center justify-between px-2.5 py-2 rounded-xl text-xs transition text-left ${
                  isSelected
                    ? 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 font-semibold border border-indigo-200/80 dark:border-indigo-800/60 shadow-2xs'
                    : 'text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800/60 border border-transparent'
                }`}
              >
                <button
                  type="button"
                  onClick={() => {
                    if (selectedProjectId !== proj.id) {
                      setSelectedProjectId(proj.id);
                      setSelectedDocId(null);
                      setSelectedDocument(null);
                      setIsCreatingDoc(false);
                      setIsOverviewActive(true);
                    } else {
                      // Clicking the active project transitions into its documents
                      setCurrentPage('documents');
                    }
                    if (isMobile) {
                      setIsMobileDrawerOpen(false);
                    }
                  }}
                  className="flex items-center gap-2.5 truncate flex-1 min-w-0 text-left py-0.5"
                >
                  <FolderGit2
                    className={`w-4 h-4 flex-shrink-0 ${
                      isSelected ? 'text-indigo-600 dark:text-indigo-400' : 'text-zinc-400'
                    }`}
                  />
                  <span className="truncate">{proj.name}</span>
                </button>

                <div className="flex items-center gap-1.5 flex-shrink-0 ml-1">
                  <span
                    className={`text-[0.5625rem] px-1.5 py-0.2 rounded-full font-mono uppercase font-semibold transition ${
                      cat === 'backlog'
                        ? 'bg-amber-100 dark:bg-amber-950/80 text-amber-700 dark:text-amber-400 border border-amber-200 dark:border-amber-800/60'
                        : cat === 'notes'
                        ? 'bg-teal-100 dark:bg-teal-950/80 text-teal-700 dark:text-teal-400 border border-teal-200 dark:border-teal-800/60'
                        : isSelected
                        ? 'bg-indigo-100 dark:bg-indigo-900/80 text-indigo-700 dark:text-indigo-300'
                        : 'hidden group-hover:inline-block text-zinc-400 dark:text-zinc-500'
                    }`}
                  >
                    {cat}
                  </span>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedProjectId(proj.id);
                      setCurrentPage('documents');
                      if (isMobile) {
                        setIsMobileDrawerOpen(false);
                      }
                    }}
                    className="flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[0.625rem] font-medium bg-zinc-100 hover:bg-indigo-600 hover:text-white dark:bg-zinc-800 dark:hover:bg-indigo-600 text-zinc-600 dark:text-zinc-300 transition"
                    title={`Open documents for ${proj.name}`}
                  >
                    <span>Docs</span>
                    <ChevronRight className="w-3 h-3" />
                  </button>
                  <div className="flex items-center gap-0.5 md:opacity-0 md:group-hover:opacity-100 transition">
                    <button
                      type="button"
                      onClick={(e) => handleOpenRenameProject(proj, e)}
                      className="p-1 rounded hover:bg-zinc-200 dark:hover:bg-zinc-700 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 transition"
                      title={`Rename ${proj.name}`}
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => handleOpenDeleteProject(proj, e)}
                      className="p-1 rounded hover:bg-red-100 dark:hover:bg-red-950/60 text-zinc-400 hover:text-red-600 dark:hover:text-red-400 transition"
                      title={`Delete ${proj.name}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Footer Info */}
      <div className="p-3 border-t border-zinc-200 dark:border-zinc-800 bg-zinc-50/50 dark:bg-zinc-900/50 text-[0.6875rem] text-zinc-400 flex items-center justify-between">
        <span className="font-mono text-[0.625rem] text-zinc-400">Vault v1.0</span>
        <button
          type="button"
          onClick={() => setShowSyncModal(true)}
          className="font-mono text-[0.625rem] text-indigo-600 dark:text-indigo-400 hover:underline flex-shrink-0"
        >
          {activeStorageMode === 'server' ? 'WAL Active' : 'Offline Vault'}
        </button>
      </div>
    </div>
  );

  // Dedicated documents sidebar for the active project
  const renderDocumentsSidebar = (isMobile: boolean = false) => (
    <div className="flex flex-col h-full flex-shrink-0 w-full">
      {/* Top Header Row with Back to Projects & Close/Collapse */}
      <div className="px-3 py-2.5 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between flex-shrink-0 bg-zinc-50/50 dark:bg-zinc-900/50">
        <button
          type="button"
          onClick={() => {
            setCurrentPage('projects');
            setIsOverviewActive(true);
            if (isMobile) setIsMobileDrawerOpen(false);
          }}
          className="flex items-center gap-1.5 text-xs font-semibold text-zinc-700 dark:text-zinc-300 hover:text-indigo-600 dark:hover:text-indigo-400 transition py-0.5"
          title="Return to Projects list"
        >
          <ArrowLeft className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
          <span>All Projects</span>
        </button>

        {isMobile ? (
          <button
            type="button"
            onClick={() => setIsMobileDrawerOpen(false)}
            className="p-1 rounded-lg text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition"
            title="Close menu"
          >
            <X className="w-4 h-4" />
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setIsSidebarOpen(false)}
            className="p-1 rounded-lg text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition"
            title="Collapse sidebar"
            id="collapse-sidebar-btn"
          >
            <PanelLeftClose className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Sub-header with Prominent Active Project Header & Quick Actions */}
      <div className="p-3 border-b border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-900/50 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0 flex-1">
            <div className="w-8 h-8 rounded-xl bg-indigo-100 dark:bg-indigo-950/70 border border-indigo-200 dark:border-indigo-800/80 flex items-center justify-center flex-shrink-0 text-indigo-600 dark:text-indigo-400 shadow-2xs">
              <FolderGit2 className="w-4 h-4" />
            </div>
            <div className="min-w-0 flex-1">
              <h2
                className="text-xs sm:text-sm font-extrabold text-zinc-900 dark:text-white truncate leading-tight tracking-tight"
                title={activeProject?.name || 'Project Documents'}
              >
                {activeProject ? activeProject.name : 'Project Documents'}
              </h2>
              <div className="flex items-center gap-1.5 text-[0.625rem] text-zinc-400 font-mono mt-0.5">
                <span>{documents.length} {documents.length === 1 ? 'doc' : 'docs'}</span>
                {activeProject?.category && (
                  <>
                    <span>•</span>
                    <span className="capitalize text-indigo-600 dark:text-indigo-400 font-semibold">
                      {activeProject.category}
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1 flex-shrink-0">
            <button
              type="button"
              onClick={() => setShowCreateFolderModal(true)}
              className="flex items-center gap-1 px-2 py-1 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 text-[0.6875rem] font-medium hover:bg-zinc-50 dark:hover:bg-zinc-700 transition shadow-2xs"
              title="Create New Document Folder"
              id="create-folder-btn"
            >
              <FolderPlus className="w-3 h-3 text-indigo-600 dark:text-indigo-400" />
              <span>Folder</span>
            </button>
            <button
              type="button"
              onClick={() => handleStartNewDoc()}
              className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 text-white text-[0.6875rem] font-semibold transition shadow-xs"
              title="Create New Document in this Project"
              id="create-doc-btn"
            >
              <Plus className="w-3 h-3" />
              <span>New</span>
            </button>
          </div>
        </div>

        <div className="relative">
          <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-zinc-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={projectSection === 'todos' ? "Filter tasks or components..." : "Filter documents or #tag..."}
            className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-xs text-zinc-800 dark:text-zinc-200 focus:outline-none focus:ring-1 focus:ring-indigo-500"
          />
        </div>
      </div>

      {/* Document list with Pinned Project Overview */}
      <div className="flex-1 overflow-y-auto p-2 space-y-1">
        {/* Pinned Project Overview Navigation */}
        <button
          type="button"
          onClick={handleSelectOverview}
          className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs transition text-left mb-2 shadow-2xs ${
            isOverviewActive
              ? 'bg-indigo-600 text-white font-semibold shadow-xs'
              : 'bg-zinc-100 hover:bg-zinc-200/80 dark:bg-zinc-800/80 dark:hover:bg-zinc-700/80 text-zinc-800 dark:text-zinc-200 font-medium'
          }`}
          id="project-overview-nav-btn"
        >
          <div className="flex items-center gap-2">
            <Award className={`w-4 h-4 ${isOverviewActive ? 'text-white' : 'text-indigo-600 dark:text-indigo-400'}`} />
            <span>Project Overview</span>
          </div>
          <span className={`text-[0.5625rem] font-mono px-1.5 py-0.5 rounded-full ${
            isOverviewActive ? 'bg-indigo-700 text-indigo-100' : 'bg-zinc-200 dark:bg-zinc-700 text-zinc-600 dark:text-zinc-300'
          }`}>
            Overview
          </span>
        </button>

        {projectSection === 'todos' ? (
          <div className="space-y-1.5">
            {/* Scope: All Project Tasks */}
            <button
              type="button"
              onClick={() => {
                setSelectedTodoFolderId('all');
                setIsOverviewActive(false);
              }}
              className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs transition text-left shadow-2xs ${
                selectedTodoFolderId === 'all' && !isOverviewActive
                  ? 'bg-indigo-600 text-white font-semibold shadow-xs'
                  : 'bg-zinc-100 hover:bg-zinc-200/80 dark:bg-zinc-800/80 dark:hover:bg-zinc-700/80 text-zinc-800 dark:text-zinc-200 font-medium'
              }`}
            >
              <div className="flex items-center gap-2 min-w-0">
                <CheckSquare className={`w-4 h-4 flex-shrink-0 ${selectedTodoFolderId === 'all' && !isOverviewActive ? 'text-white' : 'text-indigo-600 dark:text-indigo-400'}`} />
                <span className="truncate">All Project Tasks</span>
              </div>
              <span className={`text-[0.625rem] font-mono px-1.5 py-0.5 rounded-full flex-shrink-0 ${
                selectedTodoFolderId === 'all' && !isOverviewActive ? 'bg-indigo-700 text-indigo-100' : 'bg-zinc-200 dark:bg-zinc-700 text-zinc-600 dark:text-zinc-300'
              }`}>
                {activeProjectTodos.filter((t) => t.completed).length}/{activeProjectTodos.length}
              </span>
            </button>

            {/* Component Folders */}
            <div className="pt-2 border-t border-zinc-200/60 dark:border-zinc-800/60 space-y-1">
              <div className="px-2 py-1 flex items-center justify-between text-[0.6875rem] font-semibold text-zinc-400 uppercase tracking-wider">
                <span>Folders / Components</span>
                <span className="text-[0.625rem] font-mono">({folders.length})</span>
              </div>

              {folders.map((folder) => {
                const folderTodos = activeProjectTodos.filter((t) => t.folder_id === folder.id);
                const isSelected = selectedTodoFolderId === folder.id && !isOverviewActive;

                return (
                  <button
                    key={folder.id}
                    type="button"
                    onClick={() => {
                      setSelectedTodoFolderId(folder.id);
                      setIsOverviewActive(false);
                    }}
                    className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs transition text-left ${
                      isSelected
                        ? 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 font-semibold border border-indigo-200/80 dark:border-indigo-800/60'
                        : 'text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800/60'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <FolderIcon className="w-3.5 h-3.5 text-amber-500 flex-shrink-0" />
                      <span className="truncate">{folder.name}</span>
                    </div>
                    <span className="text-[0.625rem] font-mono px-1.5 py-0.5 rounded-full bg-zinc-200/70 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400 flex-shrink-0">
                      {folderTodos.filter((t) => t.completed).length}/{folderTodos.length}
                    </span>
                  </button>
                );
              })}

              {/* Scope: Unfiled / Root Tasks */}
              {activeProjectTodos.some((t) => !t.folder_id) && (
                <button
                  type="button"
                  onClick={() => {
                    setSelectedTodoFolderId('root');
                    setIsOverviewActive(false);
                  }}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-xl text-xs transition text-left ${
                    selectedTodoFolderId === 'root' && !isOverviewActive
                      ? 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 font-semibold border border-indigo-200/80 dark:border-indigo-800/60'
                      : 'text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800/60'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <FolderIcon className="w-3.5 h-3.5 text-zinc-400 flex-shrink-0" />
                    <span className="truncate">Unfiled Tasks</span>
                  </div>
                  <span className="text-[0.625rem] font-mono px-1.5 py-0.5 rounded-full bg-zinc-200/70 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400 flex-shrink-0">
                    {activeProjectTodos.filter((t) => !t.folder_id && t.completed).length}/
                    {activeProjectTodos.filter((t) => !t.folder_id).length}
                  </span>
                </button>
              )}
            </div>
          </div>
        ) : loading ? (
          <div className="p-4 text-center text-xs text-zinc-400">
            Loading documentation vault...
          </div>
        ) : filteredDocuments.length === 0 && folders.length === 0 ? (
          <div className="p-6 text-center text-xs text-zinc-400 space-y-2">
            {searchQuery.trim() ? (
              <>
                <p>No documents found matching "{searchQuery}".</p>
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="inline-flex items-center gap-1 text-indigo-600 dark:text-indigo-400 font-medium hover:underline"
                >
                  <span>Clear search filter</span>
                </button>
              </>
            ) : (
              <>
                <p>No documents in this project yet.</p>
                <div className="flex items-center justify-center gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setShowCreateFolderModal(true)}
                    className="inline-flex items-center gap-1 text-xs px-2.5 py-1 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 font-medium hover:bg-zinc-50"
                  >
                    <FolderPlus className="w-3.5 h-3.5 text-indigo-600" />
                    <span>Create Folder</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleStartNewDoc()}
                    className="inline-flex items-center gap-1 text-xs px-2.5 py-1 rounded-lg bg-indigo-600 text-white font-medium hover:bg-indigo-700"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>New Document</span>
                  </button>
                </div>
              </>
            )}
          </div>
        ) : searchQuery.trim() ? (
          // In active search, render flat matches
          <div className="space-y-1">
            {filteredDocuments.map((doc) => renderDocCard(doc))}
          </div>
        ) : (
          // Docs-style nested hierarchy: lifecycle stages -> folders -> documents
          <div className="space-y-1">
            {filteredDocuments.length === 0 && (
              <div className="p-3 text-center text-xs text-zinc-400">
                No documents in this project yet.
              </div>
            )}

            {LIFECYCLE_STAGES.map((stage) => {
              const config = LIFECYCLE_STAGE_CONFIG[stage];
              const stageFolders = folders.filter(
                (folder) => (folder.stage || 'architecture') === stage
              );
              const stageFolderIds = new Set(stageFolders.map((folder) => folder.id));
              const unfiledDocs = filteredDocuments.filter(
                (d) =>
                  d.stage === stage &&
                  (!d.folder_id || !stageFolderIds.has(d.folder_id))
              );
              const stageDocCount =
                stageFolders.reduce(
                  (count, folder) =>
                    count + filteredDocuments.filter((d) => d.folder_id === folder.id).length,
                  0
                ) + unfiledDocs.length;

              if (stageFolders.length === 0 && unfiledDocs.length === 0) return null;

              const isCollapsed = collapsedStages[stage];

              return (
                <div key={stage} className="space-y-0.5">
                  <div className="group flex items-center rounded-md hover:bg-zinc-100 dark:hover:bg-zinc-800/60 transition">
                    <button
                      type="button"
                      onClick={(e) => handleToggleStageCollapse(stage, e)}
                      className="flex items-center gap-1.5 flex-1 min-w-0 px-2 py-1.5 text-left text-[0.6875rem] font-bold uppercase tracking-wider text-zinc-500 dark:text-zinc-400"
                      title={config.description}
                    >
                      {isCollapsed ? (
                        <ChevronRight className="w-3.5 h-3.5 flex-shrink-0" />
                      ) : (
                        <ChevronDown className="w-3.5 h-3.5 flex-shrink-0" />
                      )}
                      <span className="truncate">{config.label}</span>
                      <span className="ml-1 text-[0.625rem] font-mono px-1.5 py-0.2 rounded-full bg-zinc-200/70 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400 flex-shrink-0">
                        {stageDocCount}
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleCreateDocWithStage(stage)}
                      className="p-1 mr-1 rounded text-zinc-400 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/50 transition opacity-0 group-hover:opacity-100 flex-shrink-0"
                      title={`New ${config.label} document`}
                    >
                      <Plus className="w-3 h-3" />
                    </button>
                  </div>

                  {!isCollapsed && (
                    <div className="ml-3 pl-2 border-l border-zinc-200 dark:border-zinc-800 space-y-0.5 py-0.5">
                      {stageFolders.map((folder) =>
                        renderFolderTreeNode(
                          folder,
                          filteredDocuments.filter((d) => d.folder_id === folder.id)
                        )
                      )}
                      {unfiledDocs.map(renderDocTreeItem)}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Footer Info */}
      <div className="p-3 border-t border-zinc-200 dark:border-zinc-800 bg-zinc-50/50 dark:bg-zinc-900/50 text-[0.6875rem] text-zinc-400 flex items-center justify-between">
        <span className="font-mono text-[0.625rem] text-zinc-400">Vault v1.0</span>
        <button
          type="button"
          onClick={() => setShowSyncModal(true)}
          className="font-mono text-[0.625rem] text-indigo-600 dark:text-indigo-400 hover:underline flex-shrink-0"
        >
          {activeStorageMode === 'server' ? 'WAL Active' : 'Offline Vault'}
        </button>
      </div>
    </div>
  );

  return (
    <div className="flex flex-col h-screen w-screen bg-zinc-100 dark:bg-zinc-950 text-zinc-900 dark:text-zinc-100 overflow-hidden font-sans">
      {/* Top Global Navigation Bar (Mobile & Desktop) */}
      <header className="h-12 border-b border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 flex items-center justify-between px-3 sm:px-4 z-20 flex-shrink-0 shadow-2xs">
        <div className="flex items-center gap-2 sm:gap-4">
          {/* Mobile hamburger menu toggle */}
          <button
            type="button"
            onClick={() => setIsMobileDrawerOpen(true)}
            className="md:hidden p-2 -ml-1.5 rounded-lg text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition"
            title="Open Menu"
            aria-label="Open navigation menu"
          >
            <Menu className="w-5 h-5" />
          </button>

          <button
            type="button"
            onClick={() => {
              setCurrentPage('projects');
              setIsOverviewActive(true);
            }}
            className="font-bold text-sm tracking-tight text-zinc-900 dark:text-white hover:text-indigo-600 dark:hover:text-indigo-400 transition"
            title="Go to Projects Overview"
          >
            DevDoc Vault
          </button>
        </div>

        {/* Top-Level Project Navigation Links (Docs | To-Do) */}
        {currentPage === 'documents' && activeProject && (
          <div className="flex items-center bg-zinc-100 dark:bg-zinc-800 p-0.5 rounded-lg text-xs font-semibold">
            <button
              type="button"
              onClick={() => {
                setProjectSection('docs');
                setIsOverviewActive(false);
                if (!selectedDocId && documents.length > 0) {
                  handleSelectDoc(documents[0].id);
                }
              }}
              className={`flex items-center gap-1.5 px-3 py-1 rounded-md transition ${
                projectSection === 'docs' && !isOverviewActive
                  ? 'bg-white dark:bg-zinc-900 text-indigo-600 dark:text-indigo-400 shadow-2xs'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
              }`}
              title="Project Documents"
            >
              <FileText className="w-3.5 h-3.5" />
              <span>Docs</span>
              <span className="text-[0.625rem] opacity-75 font-mono">({documents.length})</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setProjectSection('todos');
                setIsOverviewActive(false);
              }}
              className={`flex items-center gap-1.5 px-3 py-1 rounded-md transition ${
                projectSection === 'todos' && !isOverviewActive
                  ? 'bg-white dark:bg-zinc-900 text-indigo-600 dark:text-indigo-400 shadow-2xs'
                  : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200'
              }`}
              title="Project To-Do List"
            >
              <CheckSquare className="w-3.5 h-3.5" />
              <span>To-Do</span>
              <span className="text-[0.625rem] opacity-75 font-mono">({activeProjectTodos.length})</span>
            </button>
          </div>
        )}

        <div className="flex items-center gap-2">
          {/* Device Sync & Work Conversion Button */}
          <button
            type="button"
            onClick={() => setShowSyncModal(true)}
            className="flex items-center gap-1.5 px-2.5 py-1 sm:px-3 sm:py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 hover:bg-indigo-50 dark:hover:bg-indigo-950/40 hover:border-indigo-300 dark:hover:border-indigo-700 text-zinc-700 dark:text-zinc-200 text-xs font-medium transition shadow-2xs"
            title="Device Sync & Conversion"
          >
            <RefreshCw className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
            <span className="hidden xs:inline">
              {activeStorageMode === 'server' ? 'PC Server' : 'Local Vault'}
            </span>
            <span className="text-[0.625rem] px-1 py-0.2 rounded bg-indigo-100 dark:bg-indigo-900/60 text-indigo-700 dark:text-indigo-300 font-mono">
              Sync
            </span>
          </button>
        </div>
      </header>

      {/* Main Workspace Frame */}
      <div className="flex flex-1 overflow-hidden relative">
        {/* Error notification bar */}
        {error && (
          <div className="absolute top-2 left-1/2 -translate-x-1/2 z-50 px-4 py-2 bg-rose-500 text-white rounded-lg shadow-lg text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <span>{error}</span>
            <button
              type="button"
              onClick={() => setError(null)}
              className="ml-2 underline font-medium"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Mobile Off-Canvas Drawer Backdrop */}
        {isMobileDrawerOpen && (
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-xs z-40 md:hidden"
            onClick={() => setIsMobileDrawerOpen(false)}
          />
        )}

        {/* Mobile Off-Canvas Drawer */}
        <aside
          className={`fixed inset-y-0 left-0 z-50 w-72 sm:w-80 bg-white dark:bg-zinc-900 shadow-2xl flex flex-col md:hidden transition-transform duration-200 ease-in-out ${
            isMobileDrawerOpen ? 'translate-x-0' : '-translate-x-full'
          }`}
        >
          {currentPage === 'projects'
            ? renderProjectsSidebar(true)
            : renderDocumentsSidebar(true)}
        </aside>

        {/* Desktop Left Sidebar */}
        <aside
          className={`hidden md:flex border-r border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 flex-col flex-shrink-0 transition-all duration-300 ease-in-out ${
            isSidebarOpen ? 'w-72 md:w-80' : 'w-12'
          } overflow-hidden`}
        >
          {isSidebarOpen ? (
            currentPage === 'projects' ? (
              renderProjectsSidebar(false)
            ) : (
              renderDocumentsSidebar(false)
            )
          ) : (
            /* Collapsed rail for desktop */
            <div className="w-12 flex flex-col items-center py-3 h-full justify-between flex-shrink-0 bg-white dark:bg-zinc-900">
              <div className="flex flex-col items-center gap-3">
                <button
                  type="button"
                  onClick={() => setIsSidebarOpen(true)}
                  className="p-2 rounded-lg text-zinc-600 dark:text-zinc-400 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/60 transition shadow-2xs"
                  title="Expand sidebar"
                  id="expand-sidebar-btn"
                >
                  <PanelLeftOpen className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
                </button>

                <div className="w-6 h-px bg-zinc-200 dark:bg-zinc-800" />

                {currentPage === 'projects' ? (
                  <button
                    type="button"
                    onClick={() => setShowNewProjectModal(true)}
                    className="p-1.5 rounded-lg text-zinc-400 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-950/60 transition"
                    title="Create New Project"
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setIsSidebarOpen(true);
                        handleSelectOverview();
                      }}
                      className="w-7 h-7 rounded-md bg-indigo-600 flex items-center justify-center text-white text-xs font-bold shadow-2xs hover:opacity-90 transition"
                      title="Project Overview"
                    >
                      <Award className="w-4 h-4 text-white" />
                    </button>

                    <button
                      type="button"
                      onClick={() => handleStartNewDoc()}
                      className="p-1.5 rounded-lg text-zinc-400 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-950/60 transition"
                      title="Create New Document"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </>
                )}
              </div>

              <div
                className="flex flex-col items-center gap-1 text-zinc-400 cursor-pointer hover:text-zinc-600 dark:hover:text-zinc-200 transition"
                onClick={() => setIsSidebarOpen(true)}
                title={
                  currentPage === 'projects'
                    ? `${projects.length} projects`
                    : `Active: ${activeProject?.name || 'Project'} (${documents.length} docs)`
                }
              >
                <FolderGit2 className="w-4 h-4" />
                <span className="text-[0.5625rem] font-mono">
                  {currentPage === 'projects' ? projects.length : documents.length}
                </span>
              </div>
            </div>
          )}
        </aside>

        {/* Center Main Content Area: Overview or Document Editor */}
        <main className="flex-1 overflow-hidden p-2 sm:p-4">
          <div className="h-full rounded-xl overflow-hidden border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 shadow-2xs flex flex-col">
            {currentPage === 'projects' ? (
              activeProject ? (
                <ProjectOverview
                  project={activeProject}
                  documents={documents}
                  folders={folders}
                  onSelectDoc={handleSelectDoc}
                  onCreateDocWithStage={handleCreateDocWithStage}
                  onRenameProject={() => handleOpenRenameProject(activeProject)}
                  onDeleteProject={() => handleOpenDeleteProject(activeProject)}
                />
              ) : projects.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center p-6 sm:p-8">
                  <FolderGit2 className="w-12 h-12 text-zinc-300 dark:text-zinc-700 mb-3" />
                  <h3 className="text-base font-semibold text-zinc-800 dark:text-zinc-200">
                    No Projects Available
                  </h3>
                  <p className="text-xs text-zinc-400 max-w-sm mt-1 mb-5">
                    Create a new engineering project to organize your architecture decisions, runbooks, and specifications.
                  </p>
                  <button
                    type="button"
                    onClick={() => setShowNewProjectModal(true)}
                    className="flex items-center gap-2 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-xs transition"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Create First Project</span>
                  </button>
                </div>
              ) : (
                <div className="h-full flex flex-col items-center justify-center text-center p-6 sm:p-8">
                  <FolderGit2 className="w-10 h-10 text-zinc-300 dark:text-zinc-700 mb-3" />
                  <h3 className="text-sm font-semibold text-zinc-800 dark:text-zinc-200">
                    Select a project to view its overview
                  </h3>
                </div>
              )
            ) : isOverviewActive && activeProject ? (
              <ProjectOverview
                project={activeProject}
                documents={documents}
                folders={folders}
                onSelectDoc={handleSelectDoc}
                onCreateDocWithStage={handleCreateDocWithStage}
                onRenameProject={() => handleOpenRenameProject(activeProject)}
                onDeleteProject={() => handleOpenDeleteProject(activeProject)}
                onOpenTodos={() => {
                  setCurrentPage('documents');
                  setProjectSection('todos');
                  setIsOverviewActive(false);
                }}
                todoCount={activeProjectTodos.length}
              />
            ) : projectSection === 'todos' && activeProject ? (
              <ProjectTodoList
                project={activeProject}
                folders={folders}
                documents={documents}
                todos={allProjectTodos}
                archives={archives}
                selectedFolderId={selectedTodoFolderId}
                onSelectFolder={setSelectedTodoFolderId}
                onToggleTodo={handleToggleTodo}
                onCreateTodo={handleCreateTodo}
                onDeleteTodo={handleDeleteTodo}
                onArchiveTodo={handleArchiveTodo}
                onArchiveCompleted={handleArchiveCompleted}
                onArchiveChecklist={handleArchiveChecklist}
                onRestoreArchive={handleRestoreArchive}
                onNavigateToDoc={handleNavigateToDocFromTodo}
              />
            ) : isCreatingDoc || selectedDocument ? (
              <DocumentEditor
                key={isCreatingDoc ? `new-${pendingStage || targetFolderId || 'blank'}` : selectedDocument?.id}
                document={isCreatingDoc ? null : selectedDocument}
                projectId={selectedProjectId}
                folders={folders}
                initialFolderId={targetFolderId}
                initialStage={pendingStage}
                onSave={handleSaveDocument}
                onCancel={() => {
                  setIsCreatingDoc(false);
                  setTargetFolderId(null);
                  if (documents.length > 0) {
                    handleSelectDoc(documents[0].id);
                  } else {
                    setIsOverviewActive(true);
                  }
                }}
              />
            ) : projects.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center p-6 sm:p-8">
                <FolderGit2 className="w-12 h-12 text-zinc-300 dark:text-zinc-700 mb-3" />
                <h3 className="text-base font-semibold text-zinc-800 dark:text-zinc-200">
                  No Projects Available
                </h3>
                <p className="text-xs text-zinc-400 max-w-sm mt-1 mb-5">
                  Create a new engineering project to organize your architecture decisions, runbooks, and specifications.
                </p>
                <button
                  type="button"
                  onClick={() => setShowNewProjectModal(true)}
                  className="flex items-center gap-2 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-xs transition"
                >
                  <Plus className="w-4 h-4" />
                  <span>Create First Project</span>
                </button>
              </div>
            ) : (
              <div className="h-full flex flex-col items-center justify-center text-center p-6 sm:p-8">
                <BookOpen className="w-10 h-10 sm:w-12 sm:h-12 text-zinc-300 dark:text-zinc-700 mb-3" />
                <h3 className="text-sm font-semibold text-zinc-800 dark:text-zinc-200">
                  Select a document or view project overview
                </h3>
                <p className="text-xs text-zinc-400 max-w-sm mt-1 mb-4">
                  Track architecture decisions, API contracts, test strategies, and incident playbooks across mobile and PC.
                </p>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleSelectOverview}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 text-zinc-800 dark:text-zinc-200 text-xs font-medium transition"
                  >
                    <Award className="w-3.5 h-3.5 text-indigo-600" />
                    <span>Project Overview</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleStartNewDoc()}
                    className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-xs transition"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Create Document</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </main>
      </div>

      {/* Sync & Work Conversion Modal */}
      <SyncModal
        isOpen={showSyncModal}
        onClose={() => {
          setShowSyncModal(false);
          setActiveStorageMode(getStorageMode());
        }}
        onDataChanged={() => {
          loadProjects();
          if (selectedProjectId) {
            loadDocuments(selectedProjectId);
            loadFolders(selectedProjectId);
          }
        }}
      />

      {/* New Project Modal */}
      {showNewProjectModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-5 w-full max-w-sm shadow-xl space-y-4">
            <h3 className="text-sm font-bold text-zinc-900 dark:text-white">Create New Project</h3>
            <form onSubmit={handleCreateProject} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1">
                  Project Name
                </label>
                <input
                  type="text"
                  value={newProjectName}
                  onChange={(e) => setNewProjectName(e.target.value)}
                  placeholder="e.g. Distributed Payment Gateway"
                  autoFocus
                  className="w-full px-3 py-2 text-xs rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1">
                  Project Overview & Description (Optional)
                </label>
                <textarea
                  value={newProjectDescription}
                  onChange={(e) => setNewProjectDescription(e.target.value)}
                  placeholder="e.g. Centralized engineering documentation workspace for tracking architecture, delivery pipelines, and SLA recovery."
                  rows={2}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-1 focus:ring-indigo-500 resize-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
                  Project Status / Category
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(['active', 'backlog', 'notes'] as const).map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setNewProjectCategory(cat)}
                      className={`px-2 py-1.5 rounded-lg text-xs font-medium capitalize border transition flex items-center justify-center gap-1 ${
                        newProjectCategory === cat
                          ? cat === 'backlog'
                            ? 'bg-amber-50 dark:bg-amber-950/50 border-amber-500 text-amber-700 dark:text-amber-300 font-semibold shadow-2xs'
                            : cat === 'notes'
                            ? 'bg-teal-50 dark:bg-teal-950/50 border-teal-500 text-teal-700 dark:text-teal-300 font-semibold shadow-2xs'
                            : 'bg-indigo-50 dark:bg-indigo-950/50 border-indigo-500 text-indigo-700 dark:text-indigo-300 font-semibold shadow-2xs'
                          : 'border-zinc-200 dark:border-zinc-700 text-zinc-600 dark:text-zinc-400 hover:bg-zinc-50 dark:hover:bg-zinc-800'
                      }`}
                    >
                      {newProjectCategory === cat && <Check className="w-3 h-3" />}
                      <span>{cat}</span>
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2 border-t border-zinc-100 dark:border-zinc-800">
                <button
                  type="button"
                  onClick={() => setShowNewProjectModal(false)}
                  className="px-3 py-1.5 rounded-lg text-xs font-medium text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800 transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!newProjectName.trim()}
                  className="px-3 py-1.5 rounded-lg text-xs font-medium bg-indigo-600 hover:bg-indigo-700 text-white transition disabled:opacity-50"
                >
                  Create Project
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Rename Project Modal */}
      {showRenameProjectModal && projectToRename && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-5 w-full max-w-sm shadow-xl space-y-4">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
                <Edit2 className="w-3.5 h-3.5" />
              </div>
              <h3 className="text-sm font-bold text-zinc-900 dark:text-white">Edit Project Details</h3>
            </div>
            <form onSubmit={handleRenameProject} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1">
                  Project Title
                </label>
                <input
                  type="text"
                  value={renameProjectName}
                  onChange={(e) => setRenameProjectName(e.target.value)}
                  placeholder="e.g. Distributed Payment Gateway"
                  autoFocus
                  className="w-full px-3 py-2 text-xs rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1">
                  Project Overview & Description
                </label>
                <textarea
                  value={renameProjectDescription}
                  onChange={(e) => setRenameProjectDescription(e.target.value)}
                  placeholder="e.g. Core microservices platform handling high-throughput event processing and multi-region failover."
                  rows={3}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-1 focus:ring-indigo-500 resize-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1.5">
                  Project Status / Category
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(['active', 'backlog', 'notes'] as const).map((cat) => (
                    <button
                      key={cat}
                      type="button"
                      onClick={() => setRenameProjectCategory(cat)}
                      className={`px-2 py-1.5 rounded-lg text-xs font-medium capitalize border transition flex items-center justify-center gap-1 ${
                        renameProjectCategory === cat
                          ? cat === 'backlog'
                            ? 'bg-amber-50 dark:bg-amber-950/50 border-amber-500 text-amber-700 dark:text-amber-300 font-semibold shadow-2xs'
                            : cat === 'notes'
                            ? 'bg-teal-50 dark:bg-teal-950/50 border-teal-500 text-teal-700 dark:text-teal-300 font-semibold shadow-2xs'
                            : 'bg-indigo-50 dark:bg-indigo-950/50 border-indigo-500 text-indigo-700 dark:text-indigo-300 font-semibold shadow-2xs'
                          : 'border-zinc-200 dark:border-zinc-700 text-zinc-600 dark:text-zinc-400 hover:bg-zinc-50 dark:hover:bg-zinc-800'
                      }`}
                    >
                      {renameProjectCategory === cat && <Check className="w-3 h-3" />}
                      <span>{cat}</span>
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2 border-t border-zinc-100 dark:border-zinc-800">
                <button
                  type="button"
                  onClick={() => {
                    setShowRenameProjectModal(false);
                    setProjectToRename(null);
                  }}
                  className="px-3 py-1.5 rounded-lg text-xs font-medium text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800 transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!renameProjectName.trim() || isRenamingProject}
                  className="px-3 py-1.5 rounded-lg text-xs font-medium bg-indigo-600 hover:bg-indigo-700 text-white transition disabled:opacity-50"
                >
                  {isRenamingProject ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Project Confirmation Modal */}
      {showDeleteProjectModal && projectToDelete && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-5 w-full max-w-sm shadow-xl space-y-4">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-red-100 dark:bg-red-950/60 text-red-600 dark:text-red-400 flex items-center justify-center">
                <Trash2 className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-zinc-900 dark:text-white">Delete Project</h3>
                <p className="text-[0.6875rem] text-zinc-500 dark:text-zinc-400">Permanent action</p>
              </div>
            </div>

            <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
              Are you sure you want to delete <strong className="text-zinc-900 dark:text-zinc-100 font-semibold">{projectToDelete.name}</strong>?
              All associated documents, folders, and attached files in this project will be permanently removed.
            </p>

            <div className="flex justify-end gap-2 pt-2 border-t border-zinc-100 dark:border-zinc-800">
              <button
                type="button"
                onClick={() => {
                  setShowDeleteProjectModal(false);
                  setProjectToDelete(null);
                }}
                className="px-3 py-1.5 rounded-lg text-xs font-medium text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800 transition"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDeleteProject}
                disabled={isDeletingProject}
                className="px-3 py-1.5 rounded-lg text-xs font-medium bg-red-600 hover:bg-red-700 text-white transition disabled:opacity-50"
              >
                {isDeletingProject ? 'Deleting...' : 'Delete Project'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Create Folder Modal */}
      {showCreateFolderModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-5 w-full max-w-sm shadow-xl space-y-4">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
                <FolderPlus className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-zinc-900 dark:text-white">Create Folder</h3>
                <p className="text-[0.6875rem] text-zinc-500 dark:text-zinc-400">Choose a lifecycle stage and subsystem name</p>
              </div>
            </div>

            <p className="text-xs text-zinc-600 dark:text-zinc-400">
              Folders are grouped under a lifecycle stage so related specifications stay together in the sidebar.
            </p>

            <form onSubmit={handleCreateFolder} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1">
                  Folder Name
                </label>
                <input
                  type="text"
                  value={newFolderName}
                  onChange={(e) => setNewFolderName(e.target.value)}
                  placeholder="e.g. Authentication & RBAC"
                  autoFocus
                  className="w-full px-3 py-2 text-xs rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1">
                  Lifecycle Stage
                </label>
                <select
                  value={newFolderStage}
                  onChange={(e) => setNewFolderStage(e.target.value as LifecycleStage)}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                >
                  {LIFECYCLE_STAGES.map((stage) => (
                    <option key={stage} value={stage}>
                      {LIFECYCLE_STAGE_CONFIG[stage].label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex justify-end gap-2 pt-2 border-t border-zinc-100 dark:border-zinc-800">
                <button
                  type="button"
                  onClick={() => {
                    setShowCreateFolderModal(false);
                    setNewFolderName('');
                    setNewFolderStage('architecture');
                  }}
                  className="px-3 py-1.5 rounded-lg text-xs font-medium text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800 transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!newFolderName.trim()}
                  className="px-3 py-1.5 rounded-lg text-xs font-medium bg-indigo-600 hover:bg-indigo-700 text-white transition disabled:opacity-50"
                >
                  Create Folder
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Rename Folder Modal (with pencil icon) */}
      {showRenameFolderModal && folderToRename && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-5 w-full max-w-sm shadow-xl space-y-4">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
                <Edit2 className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-zinc-900 dark:text-white">Edit Folder</h3>
                <p className="text-[0.6875rem] text-zinc-500 dark:text-zinc-400">Update the name or move it to another lifecycle stage</p>
              </div>
            </div>

            <form onSubmit={handleRenameFolder} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1">
                  Folder Name
                </label>
                <input
                  type="text"
                  value={renameFolderName}
                  onChange={(e) => setRenameFolderName(e.target.value)}
                  placeholder="e.g. Core Engine Specs"
                  autoFocus
                  className="w-full px-3 py-2 text-xs rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-zinc-600 dark:text-zinc-400 mb-1">
                  Lifecycle Stage
                </label>
                <select
                  value={renameFolderStage}
                  onChange={(e) => setRenameFolderStage(e.target.value as LifecycleStage)}
                  className="w-full px-3 py-2 text-xs rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 focus:outline-none focus:ring-1 focus:ring-indigo-500"
                >
                  {LIFECYCLE_STAGES.map((stage) => (
                    <option key={stage} value={stage}>
                      {LIFECYCLE_STAGE_CONFIG[stage].label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex justify-end gap-2 pt-2 border-t border-zinc-100 dark:border-zinc-800">
                <button
                  type="button"
                  onClick={() => {
                    setShowRenameFolderModal(false);
                    setFolderToRename(null);
                  }}
                  className="px-3 py-1.5 rounded-lg text-xs font-medium text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800 transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!renameFolderName.trim() || isRenamingFolder}
                  className="px-3 py-1.5 rounded-lg text-xs font-medium bg-indigo-600 hover:bg-indigo-700 text-white transition disabled:opacity-50"
                >
                  {isRenamingFolder ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Folder Modal (with trash can icon) */}
      {showDeleteFolderModal && folderToDelete && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-xl p-5 w-full max-w-sm shadow-xl space-y-4">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-red-100 dark:bg-red-950/60 text-red-600 dark:text-red-400 flex items-center justify-center">
                <Trash2 className="w-4 h-4" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-zinc-900 dark:text-white">Delete Folder</h3>
                <p className="text-[0.6875rem] text-zinc-500 dark:text-zinc-400">Documents will be preserved</p>
              </div>
            </div>

            <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
              Are you sure you want to delete <strong className="text-zinc-900 dark:text-zinc-100 font-semibold">{folderToDelete.name}</strong>?
            </p>
            <div className="p-2.5 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/50 text-[0.6875rem] text-amber-800 dark:text-amber-300">
              🛡️ <strong>Safe Document Unlinking:</strong> Documents inside this folder will not be deleted. They will automatically be moved to your unfiled documents.
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-zinc-100 dark:border-zinc-800">
              <button
                type="button"
                onClick={() => {
                  setShowDeleteFolderModal(false);
                  setFolderToDelete(null);
                }}
                className="px-3 py-1.5 rounded-lg text-xs font-medium text-zinc-600 hover:bg-zinc-100 dark:text-zinc-400 dark:hover:bg-zinc-800 transition"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDeleteFolder}
                disabled={isDeletingFolder}
                className="px-3 py-1.5 rounded-lg text-xs font-medium bg-red-600 hover:bg-red-700 text-white transition disabled:opacity-50"
              >
                {isDeletingFolder ? 'Deleting...' : 'Delete Folder'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
