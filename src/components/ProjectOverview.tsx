import React, { useState } from 'react';
import {
  Shield,
  Layers,
  CheckCircle2,
  AlertTriangle,
  FileText,
  Plus,
  Download,
  Copy,
  Check,
  ExternalLink,
  Sparkles,
  ArrowRight,
  TrendingUp,
  GitBranch,
  Terminal,
  Activity,
  Award,
  Edit2,
  Trash2,
  Folder as FolderIcon,
  FolderPlus,
  CheckSquare,
} from 'lucide-react';
import {
  type Project,
  type DocumentWithParsedFrontmatter,
  type LifecycleStage,
  type Folder,
  LIFECYCLE_STAGE_CONFIG,
} from '@/types/vault';
import { STANDING_OUT_TEMPLATES, type StandingOutTemplate } from '../lib/templates';
import { compileProjectCaseStudy, downloadMarkdownFile } from '../lib/projectCompiler';
import { StageBadge } from './StageBadge';

interface ProjectOverviewProps {
  project: Project;
  documents: DocumentWithParsedFrontmatter[];
  folders?: Folder[];
  onSelectDoc: (id: string) => void;
  onCreateDocWithTemplate: (template: StandingOutTemplate) => void;
  onCreateDocWithStage: (stage: LifecycleStage) => void;
  onCreateFolder?: () => void;
  onRenameProject?: () => void;
  onDeleteProject?: () => void;
  onOpenDocuments?: () => void;
  onOpenTodos?: () => void;
  todoCount?: number;
  storageMode: 'server' | 'local';
}

interface ScorecardPillarStatus {
  template: StandingOutTemplate;
  isDocumented: boolean;
  matchingDoc?: DocumentWithParsedFrontmatter;
}

export const ProjectOverview: React.FC<ProjectOverviewProps> = ({
  project,
  documents,
  folders = [],
  onSelectDoc,
  onCreateDocWithTemplate,
  onCreateDocWithStage,
  onCreateFolder,
  onRenameProject,
  onDeleteProject,
  onOpenDocuments,
  onOpenTodos,
  todoCount,
  storageMode,
}) => {
  const [showExportModal, setShowExportModal] = useState(false);
  const [copied, setCopied] = useState(false);

  // Evaluate the 5 Standing-Out Pillars
  const pillarStatuses: ScorecardPillarStatus[] = STANDING_OUT_TEMPLATES.map((tmpl) => {
    let matchingDoc: DocumentWithParsedFrontmatter | undefined;

    switch (tmpl.pillarKey) {
      case 'tradeoffs':
        matchingDoc = documents.find(
          (d) =>
            d.stage === 'architecture' ||
            d.archetype === 'adr' ||
            d.title.toLowerCase().includes('adr') ||
            d.title.toLowerCase().includes('trade-off') ||
            d.content_md.toLowerCase().includes('decision')
        );
        break;
      case 'cicd':
        matchingDoc = documents.find(
          (d) =>
            d.stage === 'deployment' ||
            d.archetype === 'release_runbook' ||
            d.title.toLowerCase().includes('runbook') ||
            d.title.toLowerCase().includes('ci/cd') ||
            d.content_md.toLowerCase().includes('pipeline')
        );
        break;
      case 'what_went_wrong':
        matchingDoc = documents.find(
          (d) =>
            d.archetype === 'postmortem' ||
            d.stage === 'operations' ||
            d.title.toLowerCase().includes('post-mortem') ||
            d.title.toLowerCase().includes('bottleneck') ||
            d.title.toLowerCase().includes('what went wrong') ||
            d.content_md.toLowerCase().includes('root cause')
        );
        break;
      case 'verification':
        matchingDoc = documents.find(
          (d) =>
            d.stage === 'testing' ||
            d.archetype === 'test_strategy' ||
            d.title.toLowerCase().includes('qa') ||
            d.title.toLowerCase().includes('testing') ||
            d.content_md.toLowerCase().includes('test matrix') ||
            d.content_md.toLowerCase().includes('benchmark')
        );
        break;
      case 'quantified_impact':
        matchingDoc = documents.find(
          (d) =>
            d.title.toLowerCase().includes('impact') ||
            d.title.toLowerCase().includes('metrics') ||
            d.title.toLowerCase().includes('resume') ||
            d.content_md.toLowerCase().includes('resume bullet') ||
            d.content_md.toLowerCase().includes('operational metrics')
        );
        break;
    }

    return {
      template: tmpl,
      isDocumented: !!matchingDoc,
      matchingDoc,
    };
  });

  // 6th Pillar: Modular Domain Hierarchy & System Architecture Separation
  const hasDomainFolders = Boolean(folders && folders.length > 0);
  const folderizedDocsCount = documents.filter((d) => !!d.folder_id).length;
  const isDomainOrganized = Boolean(hasDomainFolders && (documents.length === 0 || folderizedDocsCount > 0));

  const documentedCount = pillarStatuses.filter((p) => p.isDocumented).length + (isDomainOrganized ? 1 : 0);
  const totalPillars = pillarStatuses.length + 1; // 6 Pillars
  const scorePercentage = Math.round((documentedCount / totalPillars) * 100);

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
            <span className="px-2 py-0.5 rounded-full text-xs font-mono font-medium bg-indigo-50 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400 border border-indigo-200/60 dark:border-indigo-800/60">
              {storageMode === 'server' ? 'Server Connected (WAL)' : 'Client Offline Vault'}
            </span>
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
          {onOpenDocuments && (
            <button
              type="button"
              onClick={onOpenDocuments}
              className="flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/60 dark:hover:bg-indigo-900/60 text-indigo-700 dark:text-indigo-300 text-xs font-semibold border border-indigo-200/80 dark:border-indigo-800/60 shadow-2xs transition"
              title="Browse documents in this project"
            >
              <FileText className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
              <span>Browse Documents ({documents.length}) →</span>
            </button>
          )}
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
          <button
            type="button"
            onClick={() => onCreateDocWithStage('architecture')}
            className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 text-white text-xs font-semibold shadow-xs transition"
          >
            <Plus className="w-4 h-4" />
            <span>New Document</span>
          </button>
        </div>
      </div>

      {/* 6-Pillar SWE "Standing Out" Readiness Scorecard */}
      <div className="p-6 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 shadow-xs space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-zinc-100 dark:border-zinc-800 pb-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <Award className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
              <h2 className="text-lg font-bold text-zinc-900 dark:text-white">
                SWE "Standing Out" Readiness Scorecard
              </h2>
            </div>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Evaluates whether this project demonstrates senior-level disciplines (trade-offs, CI/CD, post-mortems, deep verification, and modular domain architecture) over simple tutorial code.
            </p>
          </div>

          {/* Score Badge & Progress */}
          <div className="flex items-center gap-3">
            <div className="text-right">
              <div className="text-sm font-bold text-zinc-900 dark:text-white">
                {documentedCount} of {totalPillars} Pillars Documented
              </div>
              <div className="text-[11px] text-zinc-400">
                {scorePercentage === 100 ? '🎉 Exceptional Engineering Depth' : `${scorePercentage}% Completed`}
              </div>
            </div>
            <div className="w-12 h-12 rounded-full bg-indigo-50 dark:bg-indigo-950/60 border-2 border-indigo-500 flex items-center justify-center text-sm font-extrabold text-indigo-600 dark:text-indigo-400">
              {scorePercentage}%
            </div>
          </div>
        </div>

        {/* Pillar Cards Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {pillarStatuses.map(({ template, isDocumented, matchingDoc }) => (
            <div
              key={template.id}
              className={`p-4 rounded-xl border transition-all flex flex-col justify-between ${
                isDocumented
                  ? 'bg-emerald-50/40 dark:bg-emerald-950/20 border-emerald-200/80 dark:border-emerald-800/40'
                  : 'bg-zinc-50 dark:bg-zinc-800/40 border-zinc-200 dark:border-zinc-800'
              }`}
            >
              <div className="space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <span className="text-xs font-bold text-zinc-900 dark:text-white flex items-center gap-1.5">
                    {template.pillarName}
                  </span>
                  {isDocumented ? (
                    <span className="flex items-center gap-1 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 bg-emerald-100/80 dark:bg-emerald-900/60 px-2 py-0.5 rounded-full">
                      <CheckCircle2 className="w-3 h-3" />
                      Documented
                    </span>
                  ) : (
                    <span className="flex items-center gap-1 text-[11px] font-semibold text-amber-600 dark:text-amber-400 bg-amber-100/80 dark:bg-amber-900/60 px-2 py-0.5 rounded-full">
                      <AlertTriangle className="w-3 h-3" />
                      Missing
                    </span>
                  )}
                </div>

                <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
                  {template.shortDesc}
                </p>

                <div className="p-2 rounded-lg bg-white/70 dark:bg-zinc-900/70 border border-zinc-200/50 dark:border-zinc-800/50 text-[11px] text-zinc-500 dark:text-zinc-400 italic">
                  💡 <strong>Interviewer value:</strong> {template.interviewerInsight}
                </div>
              </div>

              {/* Action */}
              <div className="pt-4 border-t border-zinc-200/50 dark:border-zinc-800/50 mt-4 flex items-center justify-between">
                {isDocumented && matchingDoc ? (
                  <button
                    type="button"
                    onClick={() => onSelectDoc(matchingDoc.id)}
                    className="flex items-center gap-1.5 text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:text-indigo-700 transition"
                  >
                    <span>View: {matchingDoc.title.slice(0, 24)}...</span>
                    <ExternalLink className="w-3 h-3" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => onCreateDocWithTemplate(template)}
                    className="flex items-center gap-1.5 text-xs font-bold text-amber-600 dark:text-amber-400 hover:text-amber-700 bg-amber-50 dark:bg-amber-950/60 border border-amber-300 dark:border-amber-700 px-3 py-1 rounded-lg transition"
                  >
                    <Plus className="w-3 h-3" />
                    <span>+ Document This Pillar</span>
                  </button>
                )}
              </div>
            </div>
          ))}

          {/* 6th Pillar: Modular Domain Hierarchy & System Architecture Separation */}
          <div
            className={`p-4 rounded-xl border transition-all flex flex-col justify-between ${
              isDomainOrganized
                ? 'bg-emerald-50/40 dark:bg-emerald-950/20 border-emerald-200/80 dark:border-emerald-800/40'
                : 'bg-zinc-50 dark:bg-zinc-800/40 border-zinc-200 dark:border-zinc-800'
            }`}
          >
            <div className="space-y-2.5">
              <div className="flex items-start justify-between gap-2">
                <span className="text-xs font-bold text-zinc-900 dark:text-white flex items-center gap-1.5">
                  <FolderIcon className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                  <span>Domain Modularity & Subsystems</span>
                </span>
                {isDomainOrganized ? (
                  <span className="flex items-center gap-1 text-[11px] font-semibold text-emerald-600 dark:text-emerald-400 bg-emerald-100/80 dark:bg-emerald-900/60 px-2 py-0.5 rounded-full">
                    <CheckCircle2 className="w-3 h-3" />
                    Documented
                  </span>
                ) : (
                  <span className="flex items-center gap-1 text-[11px] font-semibold text-amber-600 dark:text-amber-400 bg-amber-100/80 dark:bg-amber-900/60 px-2 py-0.5 rounded-full">
                    <AlertTriangle className="w-3 h-3" />
                    Missing
                  </span>
                )}
              </div>

              <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
                Organize technical specifications, RFCs, and runbooks into domain folders (e.g. Auth, Storage,
                Networking, APIs) to prevent monolithic doc sprawl.
              </p>

              <div className="p-2 rounded-lg bg-white/70 dark:bg-zinc-900/70 border border-zinc-200/50 dark:border-zinc-800/50 text-[11px] text-zinc-500 dark:text-zinc-400 italic">
                💡 <strong>Interviewer value:</strong> Demonstrates large-scale software engineering stewardship and
                clean subsystem boundary partitioning.
              </div>
            </div>

            {/* Action */}
            <div className="pt-4 border-t border-zinc-200/50 dark:border-zinc-800/50 mt-4 flex items-center justify-between">
              {isDomainOrganized ? (
                <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                  <FolderIcon className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  <span>
                    {folders.length} {folders.length === 1 ? 'Folder' : 'Folders'} ({folderizedDocsCount} docs categorized)
                  </span>
                </div>
              ) : onCreateFolder ? (
                <button
                  type="button"
                  onClick={onCreateFolder}
                  className="flex items-center gap-1.5 text-xs font-bold text-amber-600 dark:text-amber-400 hover:text-amber-700 bg-amber-50 dark:bg-amber-950/60 border border-amber-300 dark:border-amber-700 px-3 py-1 rounded-lg transition"
                >
                  <FolderPlus className="w-3 h-3" />
                  <span>+ Create Domain Folder</span>
                </button>
              ) : (
                <span className="text-[11px] text-zinc-400">
                  Create folders in the explorer to organize
                </span>
              )}
            </div>
          </div>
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
