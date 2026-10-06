import React, { useEffect, useState } from 'react';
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
} from './lib/api';
import { DocumentEditor } from './components/DocumentEditor';
import { ProjectOverview } from './components/ProjectOverview';
import { SyncModal } from './components/SyncModal';
import {
  type Project,
  type Folder,
  type DocumentWithParsedFrontmatter,
  type UpsertDocumentInput,
  type LifecycleStage,
  type ProjectCategory,
} from '@/types/vault';
import { type StandingOutTemplate } from './lib/templates';

export default function App() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState<string>('');
  const [folders, setFolders] = useState<Folder[]>([]);
  const [collapsedFolders, setCollapsedFolders] = useState<Record<string, boolean>>({});
  const [documents, setDocuments] = useState<DocumentWithParsedFrontmatter[]>([]);
  const [selectedDocId, setSelectedDocId] = useState<string | null>(null);
  const [selectedDocument, setSelectedDocument] = useState<DocumentWithParsedFrontmatter | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [isCreatingDoc, setIsCreatingDoc] = useState(false);
  const [isOverviewActive, setIsOverviewActive] = useState(true);
  const [pendingTemplate, setPendingTemplate] = useState<StandingOutTemplate | null>(null);
  const [pendingStage, setPendingStage] = useState<LifecycleStage | undefined>(undefined);
  const [targetFolderId, setTargetFolderId] = useState<string | null>(null);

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
  const [projectFilterCategory, setProjectFilterCategory] = useState<'all' | ProjectCategory>('all');
  const [showDeleteProjectModal, setShowDeleteProjectModal] = useState(false);
  const [projectToDelete, setProjectToDelete] = useState<Project | null>(null);
  const [isDeletingProject, setIsDeletingProject] = useState(false);
  const [isRenamingProject, setIsRenamingProject] = useState(false);

  // Folder Modals State
  const [showCreateFolderModal, setShowCreateFolderModal] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [showRenameFolderModal, setShowRenameFolderModal] = useState(false);
  const [folderToRename, setFolderToRename] = useState<Folder | null>(null);
  const [renameFolderName, setRenameFolderName] = useState('');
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
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to load projects');
    } finally {
      setLoading(false);
    }
  };

  // Load documents and folders when selected project changes
  useEffect(() => {
    if (!selectedProjectId) return;
    loadDocuments(selectedProjectId);
    loadFolders(selectedProjectId);
  }, [selectedProjectId]);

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
      setIsOverviewActive(false);
      setIsCreatingDoc(false);
      setPendingTemplate(null);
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
    setPendingTemplate(null);
    setIsMobileDrawerOpen(false);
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

  const handleCreateFolder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newFolderName.trim() || !selectedProjectId) return;
    try {
      const created = await createFolderApi({
        project_id: selectedProjectId,
        name: newFolderName.trim(),
      });
      setFolders((prev) => [...prev, created].sort((a, b) => a.name.localeCompare(b.name)));
      setNewFolderName('');
      setShowCreateFolderModal(false);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to create folder');
    }
  };

  const handleOpenRenameFolder = (folder: Folder, e?: React.MouseEvent) => {
    e?.stopPropagation();
    setFolderToRename(folder);
    setRenameFolderName(folder.name);
    setShowRenameFolderModal(true);
  };

  const handleRenameFolder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!folderToRename || !renameFolderName.trim()) return;
    try {
      setIsRenamingFolder(true);
      const updated = await renameFolderApi(folderToRename.id, renameFolderName.trim());
      setFolders((prev) => prev.map((f) => (f.id === updated.id ? updated : f)));
      setShowRenameFolderModal(false);
      setFolderToRename(null);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to rename folder');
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
      setPendingTemplate(null);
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
      await loadDocuments(selectedProjectId);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to delete document');
    }
  };

  // Start new document creation (blank or template, optional folderId)
  const handleStartNewDoc = (folderId?: string | null) => {
    setIsOverviewActive(false);
    setSelectedDocId(null);
    setSelectedDocument(null);
    setPendingTemplate(null);
    setPendingStage(undefined);
    setTargetFolderId(folderId ?? null);
    setIsCreatingDoc(true);
    setIsMobileDrawerOpen(false);
  };

  // Start new document with a specific Standing Out template
  const handleCreateDocWithTemplate = (template: StandingOutTemplate) => {
    setIsOverviewActive(false);
    setSelectedDocId(null);
    setSelectedDocument(null);
    setPendingTemplate(template);
    setPendingStage(template.stage);
    setTargetFolderId(null);
    setIsCreatingDoc(true);
    setIsMobileDrawerOpen(false);
  };

  // Start new document with a specific Lifecycle stage
  const handleCreateDocWithStage = (stage: LifecycleStage) => {
    setIsOverviewActive(false);
    setSelectedDocId(null);
    setSelectedDocument(null);
    setPendingTemplate(null);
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

        <div className="flex items-center gap-1.5 mt-2 text-[10px] text-zinc-400">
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
                className="px-1.5 py-0.2 rounded bg-zinc-100 dark:bg-zinc-800/90 hover:bg-indigo-50 dark:hover:bg-indigo-950/50 hover:text-indigo-600 dark:hover:text-indigo-400 text-zinc-500 dark:text-zinc-400 text-[9px] font-mono transition"
                title={`Filter by tag #${tag}`}
              >
                #{tag}
              </button>
            ))}
            {doc.frontmatter.tags.length > 3 && (
              <span className="text-[9px] text-zinc-400 self-center">
                +{doc.frontmatter.tags.length - 3}
              </span>
            )}
          </div>
        )}
      </div>
    );
  };

  // Common project and document list component (used in desktop sidebar & mobile drawer)
  const renderSidebarContent = (isMobile: boolean = false) => (
    <div className="flex flex-col h-full flex-shrink-0 w-full">
      {/* Sidebar Top Controls */}
      <div className="px-3 py-2 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between flex-shrink-0 bg-zinc-50/50 dark:bg-zinc-900/50">
        <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
          Explorer
        </span>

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

      {/* Projects List */}
      <div className="p-3 border-b border-zinc-200 dark:border-zinc-800">
        <div className="flex items-center justify-between mb-2">
          <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
            Projects
          </span>
          <button
            type="button"
            onClick={() => setShowNewProjectModal(true)}
            className="flex items-center gap-1 px-2 py-0.5 rounded bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 text-[11px] font-medium hover:bg-indigo-100 dark:hover:bg-indigo-900/50 transition"
            title="Create New Project"
            id="create-project-btn"
          >
            <Plus className="w-3 h-3" />
            <span>New</span>
          </button>
        </div>

        {/* Project category filter pills */}
        <div className="flex items-center gap-1 mb-2 bg-zinc-100 dark:bg-zinc-800/80 p-0.5 rounded-lg text-[10px]">
          {(['all', 'active', 'backlog', 'notes'] as const).map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setProjectFilterCategory(cat)}
              className={`flex-1 py-1 rounded-md capitalize font-medium transition text-center ${
                projectFilterCategory === cat
                  ? 'bg-white dark:bg-zinc-700 text-zinc-900 dark:text-white shadow-2xs font-semibold'
                  : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="space-y-1 max-h-40 overflow-y-auto pr-0.5">
          {(() => {
            const filteredProjects = projects.filter(
              (p) => projectFilterCategory === 'all' || (p.category || 'active') === projectFilterCategory
            );
            if (filteredProjects.length === 0) {
              return (
                <div className="p-3 text-center text-xs text-zinc-400 bg-zinc-50 dark:bg-zinc-900/40 rounded-lg border border-dashed border-zinc-200 dark:border-zinc-800">
                  <p className="mb-1.5 font-medium text-zinc-500 dark:text-zinc-400">
                    {projectFilterCategory === 'all' ? 'No projects yet' : `No ${projectFilterCategory} projects`}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      if (projectFilterCategory !== 'all') {
                        setNewProjectCategory(projectFilterCategory);
                      }
                      setShowNewProjectModal(true);
                    }}
                    className="px-2.5 py-1 text-[11px] font-medium rounded-md bg-indigo-600 text-white hover:bg-indigo-700 transition"
                  >
                    + New Project
                  </button>
                </div>
              );
            }

            return filteredProjects.map((proj) => {
              const isSelected = selectedProjectId === proj.id;
              const cat = proj.category || 'active';
              return (
                <div
                  key={proj.id}
                  className={`group w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs transition text-left ${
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
                      }
                    }}
                    className="flex items-center gap-2 truncate flex-1 min-w-0 text-left py-0.5"
                  >
                    <FolderGit2
                      className={`w-4 h-4 flex-shrink-0 ${
                        isSelected ? 'text-indigo-600 dark:text-indigo-400' : 'text-zinc-400'
                      }`}
                    />
                    <span className="truncate">{proj.name}</span>
                  </button>

                  <div className="flex items-center gap-1 flex-shrink-0 ml-1">
                    <span
                      className={`text-[9px] px-1.5 py-0.2 rounded-full font-mono uppercase font-semibold transition ${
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
            });
          })()}
        </div>
      </div>

      {/* Search bar & Documents Header */}
      <div className="p-3 border-b border-zinc-200 dark:border-zinc-800 bg-zinc-50/40 dark:bg-zinc-900/40 space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
            Documents ({filteredDocuments.length})
          </span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setShowCreateFolderModal(true)}
              className="flex items-center gap-1 px-2 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 text-[11px] font-medium hover:bg-zinc-200 dark:hover:bg-zinc-700 transition"
              title="Create New Document Folder"
              id="create-folder-btn"
            >
              <FolderPlus className="w-3 h-3 text-indigo-600 dark:text-indigo-400" />
              <span>Folder</span>
            </button>
            <button
              type="button"
              onClick={() => handleStartNewDoc()}
              className="flex items-center gap-1 px-2 py-0.5 rounded bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 text-[11px] font-medium hover:bg-indigo-100 dark:hover:bg-indigo-900/50 transition"
              title="Create New Document in this Project"
              id="create-doc-btn"
            >
              <Plus className="w-3 h-3" />
              <span>New Doc</span>
            </button>
          </div>
        </div>

        <div className="relative">
          <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-zinc-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filter documents or #tag..."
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
            <span>Project Overview & Scorecard</span>
          </div>
          <span className={`text-[9px] font-mono px-1.5 py-0.5 rounded-full ${
            isOverviewActive ? 'bg-indigo-700 text-indigo-100' : 'bg-zinc-200 dark:bg-zinc-700 text-zinc-600 dark:text-zinc-300'
          }`}>
            Overview
          </span>
        </button>

        {loading ? (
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
          // In normal explorer mode, render folder tree followed by unfiled documents
          <div className="space-y-2">
            {folders.map((folder) => {
              const isCollapsed = collapsedFolders[folder.id];
              const folderDocs = filteredDocuments.filter((d) => d.folder_id === folder.id);

              return (
                <div
                  key={folder.id}
                  className="rounded-xl border border-zinc-200/80 dark:border-zinc-800 bg-zinc-50/50 dark:bg-zinc-900/30 overflow-hidden"
                >
                  {/* Folder Header Row */}
                  <div className="group flex items-center justify-between px-2.5 py-1.5 hover:bg-zinc-100/70 dark:hover:bg-zinc-800/60 transition">
                    <button
                      type="button"
                      onClick={(e) => handleToggleFolderCollapse(folder.id, e)}
                      className="flex items-center gap-1.5 min-w-0 flex-1 text-left text-xs font-semibold text-zinc-800 dark:text-zinc-200"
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
                      <span className="ml-1 text-[10px] font-mono px-1.5 py-0.2 rounded-full bg-zinc-200/70 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400">
                        {folderDocs.length}
                      </span>
                    </button>

                    {/* Folder Action Buttons: Pencil & Trash */}
                    <div className="flex items-center gap-0.5 md:opacity-0 md:group-hover:opacity-100 transition ml-1 flex-shrink-0">
                      <button
                        type="button"
                        onClick={() => handleStartNewDoc(folder.id)}
                        className="p-1 rounded hover:bg-zinc-200 dark:hover:bg-zinc-700 text-zinc-400 hover:text-indigo-600 dark:hover:text-indigo-400 transition"
                        title={`Add document to ${folder.name}`}
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => handleOpenRenameFolder(folder, e)}
                        className="p-1 rounded hover:bg-zinc-200 dark:hover:bg-zinc-700 text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 transition"
                        title={`Rename ${folder.name}`}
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

                  {/* Folder Documents */}
                  {!isCollapsed && (
                    <div className="p-1.5 space-y-1 bg-white dark:bg-zinc-950/40 border-t border-zinc-100 dark:border-zinc-800/60">
                      {folderDocs.length === 0 ? (
                        <div className="py-2 px-2 text-center text-[11px] text-zinc-400 italic">
                          <span>Empty folder. </span>
                          <button
                            type="button"
                            onClick={() => handleStartNewDoc(folder.id)}
                            className="text-indigo-600 dark:text-indigo-400 font-medium hover:underline inline-flex items-center gap-0.5 ml-1"
                          >
                            <Plus className="w-3 h-3" /> Add doc
                          </button>
                        </div>
                      ) : (
                        folderDocs.map((doc) => renderDocCard(doc))
                      )}
                    </div>
                  )}
                </div>
              );
            })}

            {/* Unfiled Documents Section */}
            {(() => {
              const unfiledDocs = filteredDocuments.filter(
                (d) => !d.folder_id || !folders.some((f) => f.id === d.folder_id)
              );
              if (unfiledDocs.length === 0 && folders.length > 0) return null;

              return (
                <div className={folders.length > 0 ? "pt-2 border-t border-zinc-200/70 dark:border-zinc-800/70 space-y-1" : "space-y-1"}>
                  {folders.length > 0 && (
                    <div className="px-2 py-1 flex items-center justify-between text-[11px] font-semibold text-zinc-500 dark:text-zinc-400">
                      <span>Unfiled Documents</span>
                      <span className="text-[10px] font-mono px-1.5 py-0.2 rounded-full bg-zinc-200/60 dark:bg-zinc-800">
                        {unfiledDocs.length}
                      </span>
                    </div>
                  )}
                  {unfiledDocs.map((doc) => renderDocCard(doc))}
                </div>
              );
            })()}

            {folders.length === 0 && filteredDocuments.length > 0 && (
              <div className="p-3 mt-3 rounded-xl border border-dashed border-zinc-200 dark:border-zinc-800 bg-zinc-50/50 dark:bg-zinc-900/30 text-center">
                <FolderPlus className="w-5 h-5 mx-auto text-zinc-400 mb-1" />
                <p className="text-xs text-zinc-700 dark:text-zinc-300 font-medium">Group into Folders</p>
                <p className="text-[11px] text-zinc-400 mt-0.5 mb-2">Organize system specifications by domain & improve SWE readiness.</p>
                <button
                  type="button"
                  onClick={() => setShowCreateFolderModal(true)}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 hover:bg-indigo-100 text-indigo-600 dark:text-indigo-400 text-xs font-medium transition"
                >
                  <FolderPlus className="w-3.5 h-3.5" />
                  <span>Create Folder</span>
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Footer Info */}
      <div className="p-3 border-t border-zinc-200 dark:border-zinc-800 bg-zinc-50/50 dark:bg-zinc-900/50 text-[11px] text-zinc-400 flex items-center justify-between">
        <span className="truncate">Project: {activeProject?.name || 'Default'}</span>
        <button
          type="button"
          onClick={() => setShowSyncModal(true)}
          className="font-mono text-[10px] text-indigo-600 dark:text-indigo-400 hover:underline flex-shrink-0"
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
        <div className="flex items-center gap-2 sm:gap-3">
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

          <div className="flex items-center gap-2">
            <div className="w-6 h-6 rounded-md bg-indigo-600 flex items-center justify-center text-white font-bold text-xs shadow-2xs">
              D
            </div>
            <span className="font-bold text-xs sm:text-sm tracking-tight text-zinc-900 dark:text-white">
              DevDoc Vault
            </span>
            <span className="text-[9px] px-1.5 py-0.2 rounded bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 font-mono border border-indigo-200/60 dark:border-indigo-800/40">
              {activeStorageMode === 'server' ? 'SQLite' : 'Offline'}
            </span>
          </div>

          <span className="hidden sm:inline-block text-[11px] px-2 py-0.5 rounded-md bg-zinc-100 dark:bg-zinc-800 text-zinc-500 dark:text-zinc-400 font-medium truncate max-w-[200px]">
            {activeProject ? activeProject.name : 'No Project'}
          </span>
        </div>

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
            <span className="text-[10px] px-1 py-0.2 rounded bg-indigo-100 dark:bg-indigo-900/60 text-indigo-700 dark:text-indigo-300 font-mono">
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
          {renderSidebarContent(true)}
        </aside>

        {/* Desktop Left Sidebar */}
        <aside
          className={`hidden md:flex border-r border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 flex-col flex-shrink-0 transition-all duration-300 ease-in-out ${
            isSidebarOpen ? 'w-72 md:w-80' : 'w-12'
          } overflow-hidden`}
        >
          {isSidebarOpen ? (
            renderSidebarContent(false)
          ) : (
            /* Collapsed rail for desktop */
            <div className="w-12 flex flex-col items-center py-3 h-full justify-between flex-shrink-0 bg-white dark:bg-zinc-900">
              <div className="flex flex-col items-center gap-3">
                <button
                  type="button"
                  onClick={() => setIsSidebarOpen(true)}
                  className="p-2 rounded-lg text-zinc-600 dark:text-zinc-400 hover:text-indigo-600 dark:hover:text-indigo-400 hover:bg-indigo-50 dark:hover:bg-indigo-950/60 transition shadow-2xs"
                  title="Expand Projects & Documents"
                  id="expand-sidebar-btn"
                >
                  <PanelLeftOpen className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
                </button>

                <div className="w-6 h-px bg-zinc-200 dark:bg-zinc-800" />

                <button
                  type="button"
                  onClick={() => {
                    setIsSidebarOpen(true);
                    handleSelectOverview();
                  }}
                  className="w-7 h-7 rounded-md bg-indigo-600 flex items-center justify-center text-white text-xs font-bold shadow-2xs hover:opacity-90 transition"
                  title="Project Overview & Scorecard"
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
              </div>

              <div
                className="flex flex-col items-center gap-1 text-zinc-400 cursor-pointer hover:text-zinc-600 dark:hover:text-zinc-200 transition"
                onClick={() => setIsSidebarOpen(true)}
                title={`Active: ${activeProject?.name || 'Project'} (${documents.length} docs)`}
              >
                <FolderGit2 className="w-4 h-4" />
                <span className="text-[9px] font-mono">{documents.length}</span>
              </div>
            </div>
          )}
        </aside>

        {/* Center Main Content Area: Overview or Document Editor */}
        <main className="flex-1 overflow-hidden p-2 sm:p-4">
          <div className="h-full rounded-xl overflow-hidden border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 shadow-2xs flex flex-col">
            {isOverviewActive && activeProject ? (
              <ProjectOverview
                project={activeProject}
                documents={documents}
                folders={folders}
                onSelectDoc={handleSelectDoc}
                onCreateDocWithTemplate={handleCreateDocWithTemplate}
                onCreateDocWithStage={handleCreateDocWithStage}
                onCreateFolder={() => setShowCreateFolderModal(true)}
                onRenameProject={() => handleOpenRenameProject(activeProject)}
                onDeleteProject={() => handleOpenDeleteProject(activeProject)}
                storageMode={activeStorageMode}
              />
            ) : isCreatingDoc || selectedDocument ? (
              <DocumentEditor
                key={isCreatingDoc ? `new-${pendingTemplate?.id || pendingStage || targetFolderId || 'blank'}` : selectedDocument?.id}
                document={isCreatingDoc ? null : selectedDocument}
                projectId={selectedProjectId}
                folders={folders}
                initialFolderId={targetFolderId}
                initialTemplate={pendingTemplate}
                initialStage={pendingStage}
                onSave={handleSaveDocument}
                onCancel={() => {
                  setIsCreatingDoc(false);
                  setPendingTemplate(null);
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
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400">Permanent action</p>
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
                <h3 className="text-sm font-bold text-zinc-900 dark:text-white">Create Document Folder</h3>
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400">Organize specifications by subsystem</p>
              </div>
            </div>

            <p className="text-xs text-zinc-600 dark:text-zinc-400">
              Categorize documents into modular domains (e.g. Authentication, Billing Engine, Network, Storage) to cover all system design aspects.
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
              <div className="flex justify-end gap-2 pt-2 border-t border-zinc-100 dark:border-zinc-800">
                <button
                  type="button"
                  onClick={() => {
                    setShowCreateFolderModal(false);
                    setNewFolderName('');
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
                <h3 className="text-sm font-bold text-zinc-900 dark:text-white">Rename Folder</h3>
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400">Update subsystem name</p>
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
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400">Documents will be preserved</p>
              </div>
            </div>

            <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
              Are you sure you want to delete <strong className="text-zinc-900 dark:text-zinc-100 font-semibold">{folderToDelete.name}</strong>?
            </p>
            <div className="p-2.5 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/50 text-[11px] text-amber-800 dark:text-amber-300">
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
