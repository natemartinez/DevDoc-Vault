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
} from 'lucide-react';
import {
  fetchProjects,
  createProjectApi,
  fetchDocuments,
  saveDocumentApi,
  deleteDocumentApi,
  fetchDocument,
  getStorageMode,
} from './lib/api';
import { DocumentEditor } from './components/DocumentEditor';
import { SyncModal } from './components/SyncModal';
import {
  type Project,
  type DocumentWithParsedFrontmatter,
  type UpsertDocumentInput,
} from '@/types/vault';

export default function App() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState<string>('');
  const [documents, setDocuments] = useState<DocumentWithParsedFrontmatter[]>([]);
  const [selectedDocId, setSelectedDocId] = useState<string | null>(null);
  const [selectedDocument, setSelectedDocument] = useState<DocumentWithParsedFrontmatter | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [isCreatingDoc, setIsCreatingDoc] = useState(false);
  const [showNewProjectModal, setShowNewProjectModal] = useState(false);
  const [newProjectName, setNewProjectName] = useState('');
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
      if (projs.length > 0 && !selectedProjectId) {
        setSelectedProjectId(projs[0].id);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to load projects');
    } finally {
      setLoading(false);
    }
  };

  // Load documents when selected project changes
  useEffect(() => {
    if (!selectedProjectId) return;
    loadDocuments(selectedProjectId);
  }, [selectedProjectId]);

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
        } else if (docs.length > 0) {
          const detailed = await fetchDocument(docs[0].id);
          setSelectedDocId(detailed.id);
          setSelectedDocument(detailed);
        } else {
          setSelectedDocId(null);
          setSelectedDocument(null);
        }
      } else if (!isCreatingDoc && docs.length > 0) {
        // Automatically select the first document
        const detailed = await fetchDocument(docs[0].id);
        setSelectedDocId(detailed.id);
        setSelectedDocument(detailed);
      } else if (docs.length === 0) {
        setSelectedDocId(null);
        setSelectedDocument(null);
      }
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to load documents');
    }
  };

  // Handle document selection
  const handleSelectDoc = async (id: string) => {
    try {
      setIsCreatingDoc(false);
      setSelectedDocId(id);
      setIsMobileDrawerOpen(false); // Close mobile drawer when document is selected
      const detailed = await fetchDocument(id);
      setSelectedDocument(detailed);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to load document details');
    }
  };

  // Create Project
  const handleCreateProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newProjectName.trim()) return;
    try {
      const proj = await createProjectApi({ name: newProjectName.trim() });
      setProjects((prev) => [proj, ...prev]);
      setSelectedProjectId(proj.id);
      setSelectedDocId(null);
      setSelectedDocument(null);
      setIsCreatingDoc(false);
      setNewProjectName('');
      setShowNewProjectModal(false);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to create project');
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
      }
      await loadDocuments(selectedProjectId);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Failed to delete document');
    }
  };

  // Start new document creation
  const handleStartNewDoc = () => {
    setSelectedDocId(null);
    setSelectedDocument(null);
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

  // Common project and document list component (used in desktop sidebar & mobile drawer)
  const renderSidebarContent = (isMobile: boolean = false) => (
    <div className="flex flex-col h-full flex-shrink-0 w-full">
      {/* Sidebar Top Header with Brand & Collapse/Close Trigger */}
      <div className="p-3 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between flex-shrink-0">
        <div className="flex items-center gap-2">
          <div className="w-6 h-6 rounded-md bg-indigo-600 flex items-center justify-center text-white font-bold text-xs shadow-2xs">
            D
          </div>
          <div className="flex items-center gap-1.5">
            <span className="font-bold text-xs tracking-tight text-zinc-900 dark:text-white">
              DevDoc Vault
            </span>
            <span className="text-[9px] px-1 py-0.2 rounded bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 font-mono border border-indigo-200/60 dark:border-indigo-800/40">
              {activeStorageMode === 'server' ? 'SQLite' : 'Offline'}
            </span>
          </div>
        </div>

        {isMobile ? (
          <button
            type="button"
            onClick={() => setIsMobileDrawerOpen(false)}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition"
            title="Close menu"
          >
            <X className="w-5 h-5" />
          </button>
        ) : (
          <button
            type="button"
            onClick={() => setIsSidebarOpen(false)}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition"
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

        <div className="space-y-1 max-h-40 overflow-y-auto pr-0.5">
          {projects.map((proj) => {
            const isSelected = selectedProjectId === proj.id;
            return (
              <button
                key={proj.id}
                type="button"
                onClick={() => {
                  if (selectedProjectId !== proj.id) {
                    setSelectedProjectId(proj.id);
                    setSelectedDocId(null);
                    setSelectedDocument(null);
                    setIsCreatingDoc(false);
                  }
                }}
                className={`w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-xs transition text-left ${
                  isSelected
                    ? 'bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 font-semibold border border-indigo-200/80 dark:border-indigo-800/60 shadow-2xs'
                    : 'text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800/60 border border-transparent'
                }`}
              >
                <div className="flex items-center gap-2 truncate">
                  <FolderGit2
                    className={`w-4 h-4 flex-shrink-0 ${
                      isSelected ? 'text-indigo-600 dark:text-indigo-400' : 'text-zinc-400'
                    }`}
                  />
                  <span className="truncate">{proj.name}</span>
                </div>
                {isSelected && (
                  <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-indigo-100 dark:bg-indigo-900/80 text-indigo-700 dark:text-indigo-300 font-mono font-medium">
                    active
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Search bar & Documents Header */}
      <div className="p-3 border-b border-zinc-200 dark:border-zinc-800 bg-zinc-50/40 dark:bg-zinc-900/40 space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
            Documents ({filteredDocuments.length})
          </span>
          <button
            type="button"
            onClick={handleStartNewDoc}
            className="flex items-center gap-1 px-2 py-0.5 rounded bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 text-[11px] font-medium hover:bg-indigo-100 dark:hover:bg-indigo-900/50 transition"
            title="Create New Document in this Project"
          >
            <Plus className="w-3 h-3" />
            <span>New Doc</span>
          </button>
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

      {/* Document list */}
      <div className="flex-1 overflow-y-auto p-2 space-y-1">
        {loading ? (
          <div className="p-4 text-center text-xs text-zinc-400">
            Loading documentation vault...
          </div>
        ) : filteredDocuments.length === 0 ? (
          <div className="p-6 text-center text-xs text-zinc-400 space-y-2">
            <p>No documents found.</p>
            <button
              type="button"
              onClick={handleStartNewDoc}
              className="inline-flex items-center gap-1 text-indigo-600 dark:text-indigo-400 font-medium hover:underline"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Create first document</span>
            </button>
          </div>
        ) : (
          filteredDocuments.map((doc) => {
            const isSelected = selectedDocId === doc.id && !isCreatingDoc;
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
          })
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
                  onClick={() => setIsSidebarOpen(true)}
                  className="w-7 h-7 rounded-md bg-indigo-600 flex items-center justify-center text-white text-xs font-bold shadow-2xs hover:opacity-90 transition"
                  title={`DevDoc Vault - ${activeProject?.name || 'Project'} (Click to expand)`}
                >
                  D
                </button>

                <button
                  type="button"
                  onClick={handleStartNewDoc}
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

        {/* Center Main Content Area: Document Editor */}
        <main className="flex-1 overflow-hidden p-2 sm:p-4">
          <div className="h-full rounded-xl overflow-hidden border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 shadow-2xs">
            {isCreatingDoc || selectedDocument ? (
              <DocumentEditor
                key={isCreatingDoc ? 'new' : selectedDocument?.id}
                document={isCreatingDoc ? null : selectedDocument}
                projectId={selectedProjectId}
                onSave={handleSaveDocument}
                onCancel={() => {
                  setIsCreatingDoc(false);
                  if (documents.length > 0) {
                    handleSelectDoc(documents[0].id);
                  }
                }}
              />
            ) : (
              <div className="h-full flex flex-col items-center justify-center text-center p-6 sm:p-8">
                <BookOpen className="w-10 h-10 sm:w-12 sm:h-12 text-zinc-300 dark:text-zinc-700 mb-3" />
                <h3 className="text-sm font-semibold text-zinc-800 dark:text-zinc-200">
                  Select a document to edit or preview
                </h3>
                <p className="text-xs text-zinc-400 max-w-sm mt-1 mb-4">
                  Track architecture decisions, API contracts, test strategies, and incident playbooks across mobile and PC.
                </p>
                <button
                  type="button"
                  onClick={handleStartNewDoc}
                  className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-xs transition"
                >
                  <Plus className="w-4 h-4" />
                  <span>Create Document</span>
                </button>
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
          }
        }}
      />

      {/* New Project Modal */}
      {showNewProjectModal && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white dark:bg-zinc-900 rounded-xl border border-zinc-200 dark:border-zinc-800 max-w-md w-full p-5 sm:p-6 shadow-xl">
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-base font-bold text-zinc-900 dark:text-white">
                Create New Project
              </h3>
              <button
                type="button"
                onClick={() => setShowNewProjectModal(false)}
                className="text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <p className="text-xs text-zinc-500 mb-4">
              Enter a project name to create a dedicated documentation workspace.
            </p>
            <form onSubmit={handleCreateProject}>
              <input
                type="text"
                value={newProjectName}
                onChange={(e) => setNewProjectName(e.target.value)}
                placeholder="e.g. Payments Gateway v2, Mobile App"
                className="w-full px-3 py-2 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-xs text-zinc-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-indigo-500 mb-4"
                autoFocus
              />
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowNewProjectModal(false)}
                  className="px-3 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 text-zinc-600 dark:text-zinc-400 text-xs font-medium hover:bg-zinc-50 dark:hover:bg-zinc-800 transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!newProjectName.trim()}
                  className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-medium shadow-xs transition"
                >
                  Create Project
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
