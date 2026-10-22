import React, { useState } from 'react';
import {
  Layers,
  FileText,
  Plus,
  Download,
  Copy,
  Check,
  ArrowRight,
  Edit2,
  Trash2,
  CheckSquare,
} from 'lucide-react';
import {
  type Project,
  type DocumentWithParsedFrontmatter,
  type LifecycleStage,
  type Folder,
  LIFECYCLE_STAGE_CONFIG,
} from '@/types/vault';
import { compileProjectCaseStudy, downloadMarkdownFile } from '../lib/projectCompiler';
import { StageBadge } from './StageBadge';

interface ProjectOverviewProps {
  project: Project;
  documents: DocumentWithParsedFrontmatter[];
  folders?: Folder[];
  onSelectDoc: (id: string) => void;
  onCreateDocWithStage: (stage: LifecycleStage) => void;
  onRenameProject?: () => void;
  onDeleteProject?: () => void;
  onOpenTodos?: () => void;
  todoCount?: number;
}

export const ProjectOverview: React.FC<ProjectOverviewProps> = ({
  project,
  documents,
  folders = [],
  onSelectDoc,
  onCreateDocWithStage,
  onRenameProject,
  onDeleteProject,
  onOpenTodos,
  todoCount,
}) => {
  const [showExportModal, setShowExportModal] = useState(false);
  const [copied, setCopied] = useState(false);

  const compiledMarkdown = compileProjectCaseStudy(project, documents);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(compiledMarkdown);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback
    }
  };

  const handleDownload = () => {
    const filename = `${project.slug}-case-study-README.md`;
    downloadMarkdownFile(filename, compiledMarkdown);
  };

  return (
    <div className="flex-1 overflow-y-auto bg-zinc-50/50 dark:bg-zinc-950 p-4 sm:p-8 space-y-8">
      {/* Executive Project Header Banner */}
      <div className="p-6 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 shadow-xs flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="space-y-2">
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-zinc-900 dark:text-white">
              {project.name}
            </h1>
            {project.category && (
              <span
                className={`px-2.5 py-0.5 rounded-full text-xs font-semibold capitalize border ${
                  project.category === 'backlog'
                    ? 'bg-orange-50 dark:bg-orange-950/40 text-orange-700 dark:text-orange-300 border-orange-200 dark:border-orange-800/60'
                    : project.category === 'notes'
                    ? 'bg-teal-50 dark:bg-teal-950/40 text-teal-700 dark:text-teal-300 border-teal-200 dark:border-teal-800/60'
                    : 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/60'
                }`}
              >
                ● {project.category}
              </span>
            )}
            {folders.length > 0 && (
              <span className="px-2 py-0.5 rounded-full text-xs font-mono font-medium bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 border border-zinc-200 dark:border-zinc-700">
                {folders.length} {folders.length === 1 ? 'folder' : 'folders'}
              </span>
            )}
          </div>
          <p className="text-sm text-zinc-600 dark:text-zinc-300 max-w-2xl leading-relaxed">
            {project.description?.trim()
              ? project.description
              : 'No project description provided. Click Rename to set project architecture overview.'}
          </p>
          <div className="flex items-center gap-4 text-xs text-zinc-400 font-mono pt-1">
            <span>Slug: <strong className="text-zinc-600 dark:text-zinc-300 font-normal">{project.slug}</strong></span>
            <span>•</span>
            <span>Created: <strong className="text-zinc-600 dark:text-zinc-300 font-normal">{new Date(project.created_at).toLocaleDateString()}</strong></span>
            <span>•</span>
            <span>Total Docs: <strong className="text-indigo-600 dark:text-indigo-400">{documents.length}</strong></span>
          </div>
        </div>

        {/* Primary Action Buttons */}
        <div className="flex items-center gap-2 flex-wrap">
          {onRenameProject && (
            <button
              type="button"
              onClick={onRenameProject}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-800 hover:bg-zinc-50 dark:hover:bg-zinc-700 text-zinc-700 dark:text-zinc-200 text-xs font-medium shadow-2xs transition"
              title="Rename this project"
            >
              <Edit2 className="w-3.5 h-3.5 text-zinc-500 dark:text-zinc-400" />
              <span>Rename</span>
            </button>
          )}

          {onDeleteProject && (
            <button
              type="button"
              onClick={onDeleteProject}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-red-200/80 dark:border-red-900/50 bg-red-50/50 dark:bg-red-950/30 hover:bg-red-100 dark:hover:bg-red-900/50 text-red-600 dark:text-red-400 text-xs font-medium shadow-2xs transition"
              title="Delete this project"
            >
              <Trash2 className="w-3.5 h-3.5 text-red-500" />
              <span>Delete</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setShowExportModal(true)}
            className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-zinc-800 dark:text-zinc-200 text-xs font-semibold shadow-2xs transition"
            title="Generate a GitHub-ready README from this project's documents"
          >
            <Download className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
            <span className="hidden sm:inline">Export Case Study</span>
            <span className="sm:hidden">Export</span>
          </button>
          {onOpenTodos && (
            <button
              type="button"
              onClick={onOpenTodos}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/60 dark:hover:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300 text-xs font-semibold border border-emerald-200/80 dark:border-emerald-800/60 shadow-2xs transition"
              title="View to-do tasks for this project"
            >
              <CheckSquare className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              <span>To-Do List {todoCount !== undefined ? `(${todoCount})` : ''} →</span>
            </button>
          )}
        </div>
      </div>

      {/* Lifecycle Stage Explorer */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Layers className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
            <h2 className="text-lg font-bold text-zinc-900 dark:text-white">
              Lifecycle Stages Coverage
            </h2>
          </div>
          <span className="text-xs text-zinc-400">
            Click any document to inspect or edit
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {(
            [
              'architecture',
              'development',
              'testing',
              'deployment',
              'operations',
              'backlog',
              'notes',
            ] as LifecycleStage[]
          ).map((stg) => {
              const config = LIFECYCLE_STAGE_CONFIG[stg];
              const stgDocs = documents.filter((d) => d.stage === stg);

              return (
                <div
                  key={stg}
                  className="p-5 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 shadow-xs flex flex-col justify-between"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <StageBadge stage={stg} />
                      <span className="text-xs font-mono font-semibold text-zinc-400">
                        {stgDocs.length} {stgDocs.length === 1 ? 'doc' : 'docs'}
                      </span>
                    </div>

                    <p className="text-xs text-zinc-500 dark:text-zinc-400">
                      {config.description}
                    </p>

                    <div className="space-y-1.5 pt-2 border-t border-zinc-100 dark:border-zinc-800 max-h-36 overflow-y-auto">
                      {stgDocs.length === 0 ? (
                        <div className="text-xs text-zinc-400 italic py-2">
                          No documents in this stage yet.
                        </div>
                      ) : (
                        stgDocs.map((doc) => (
                          <button
                            key={doc.id}
                            type="button"
                            onClick={() => onSelectDoc(doc.id)}
                            className="w-full text-left p-2 rounded-lg hover:bg-zinc-50 dark:hover:bg-zinc-800/60 transition group flex items-center justify-between"
                          >
                            <span className="text-xs font-medium text-zinc-800 dark:text-zinc-200 truncate group-hover:text-indigo-600 dark:group-hover:text-indigo-400">
                              {doc.title}
                            </span>
                            <ArrowRight className="w-3 h-3 text-zinc-300 dark:text-zinc-600 group-hover:text-indigo-500 flex-shrink-0 ml-2" />
                          </button>
                        ))
                      )}
                    </div>
                  </div>

                  <div className="pt-3 mt-3 border-t border-zinc-100 dark:border-zinc-800">
                    <button
                      type="button"
                      onClick={() => onCreateDocWithStage(stg)}
                      className="flex items-center gap-1.5 text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:text-indigo-700 transition"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add {config.label} Doc</span>
                    </button>
                  </div>
                </div>
              );
            }
          )}
        </div>
      </div>

      {/* Export Case Study Modal */}
      {showExportModal && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 z-50">
          <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl w-full max-w-4xl max-h-[85vh] flex flex-col shadow-2xl">
            {/* Modal Header */}
            <div className="p-5 border-b border-zinc-200 dark:border-zinc-800 flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-zinc-900 dark:text-white flex items-center gap-2">
                  <FileText className="w-4 h-4 text-indigo-600" />
                  <span>Synthesized Engineering Case Study / README</span>
                </h3>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  Ready to copy into your repository's <code>README.md</code> or share with interviewers.
                </p>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopy}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-xs font-medium text-zinc-800 dark:text-zinc-200 transition"
                >
                  {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copied ? 'Copied!' : 'Copy Markdown'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleDownload}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium transition"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Download README.md</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowExportModal(false)}
                  className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition ml-2"
                >
                  ✕
                </button>
              </div>
            </div>

            {/* Modal Body: Code Preview */}
            <div className="flex-1 overflow-y-auto p-5 font-mono text-xs text-zinc-800 dark:text-zinc-200 bg-zinc-50 dark:bg-zinc-950 whitespace-pre-wrap leading-relaxed select-text">
              {compiledMarkdown}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
