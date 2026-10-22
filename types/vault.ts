/**
 * DevDoc Vault - Core Type Definitions
 * Strict TypeScript types for local-first software project documentation
 */

/**
 * 5 Mandatory Development Lifecycle Stages + Backlog & Notes Workspaces
 */
export type LifecycleStage =
  | 'architecture' // ADRs, System Topologies, RFCs, C4 Models
  | 'development'  // API Contracts, Module Specs, Env setups, Data Models
  | 'testing'      // Test Strategies, QA Checklists, Load Test Specs, E2E Plans
  | 'deployment'   // Release Runbooks, Migrations, Rollback Procedures, Infra Provisioning
  | 'operations'   // Postmortems, Incident Playbooks, SLA/SLO Specs, On-call Guides
  | 'backlog'      // Roadmaps, Epics, Feature Backlog, User Stories
  | 'notes';       // Engineering Scratchpads, Meeting Notes, Quick References

export const CORE_LIFECYCLE_STAGES: readonly LifecycleStage[] = [
  'architecture',
  'development',
  'testing',
  'deployment',
  'operations',
] as const;

export const LIFECYCLE_STAGES: readonly LifecycleStage[] = [
  'architecture',
  'development',
  'testing',
  'deployment',
  'operations',
  'backlog',
  'notes',
] as const;

export interface LifecycleStageMetadata {
  id: LifecycleStage;
  label: string;
  description: string;
  defaultArchetypes: Archetype[];
}

export const LIFECYCLE_STAGE_CONFIG: Record<LifecycleStage, LifecycleStageMetadata> = {
  architecture: {
    id: 'architecture',
    label: 'Architecture',
    description: 'System topologies, Architecture Decision Records (ADRs), and RFCs',
    defaultArchetypes: ['adr', 'system_topology', 'c4_model', 'rfc'],
  },
  development: {
    id: 'development',
    label: 'Development',
    description: 'API contracts, module specifications, environment setups, and data models',
    defaultArchetypes: ['api_contract', 'module_spec', 'env_setup', 'data_model'],
  },
  testing: {
    id: 'testing',
    label: 'Testing',
    description: 'Test strategies, QA checklists, integration plans, and load test specs',
    defaultArchetypes: ['test_strategy', 'qa_checklist', 'load_test_spec', 'e2e_plan'],
  },
  deployment: {
    id: 'deployment',
    label: 'Deployment',
    description: 'Release runbooks, database migrations, and infrastructure provisioning',
    defaultArchetypes: ['release_runbook', 'migration_guide', 'rollback_procedure', 'infra_provisioning'],
  },
  operations: {
    id: 'operations',
    label: 'Operations',
    description: 'Incident postmortems, triage runbooks, SLO specs, and playbooks',
    defaultArchetypes: ['postmortem', 'incident_playbook', 'sla_slo_spec', 'oncall_guide'],
  },
  backlog: {
    id: 'backlog',
    label: 'Backlog',
    description: 'Roadmaps, feature backlog, epics, and unprioritized ideas',
    defaultArchetypes: ['backlog_item', 'feature_request', 'roadmap_epic'],
  },
  notes: {
    id: 'notes',
    label: 'Notes',
    description: 'Engineering scratchpads, meeting notes, research, and quick references',
    defaultArchetypes: ['general_note', 'meeting_notes', 'research_scratchpad'],
  },
};

/**
 * Document Archetypes per Stage
 */
export type ArchitectureArchetype = 'adr' | 'system_topology' | 'c4_model' | 'rfc';
export type DevelopmentArchetype = 'api_contract' | 'module_spec' | 'env_setup' | 'data_model';
export type TestingArchetype = 'test_strategy' | 'qa_checklist' | 'load_test_spec' | 'e2e_plan';
export type DeploymentArchetype = 'release_runbook' | 'migration_guide' | 'rollback_procedure' | 'infra_provisioning';
export type OperationsArchetype = 'postmortem' | 'incident_playbook' | 'sla_slo_spec' | 'oncall_guide';
export type BacklogArchetype = 'backlog_item' | 'feature_request' | 'roadmap_epic';
export type NotesArchetype = 'general_note' | 'meeting_notes' | 'research_scratchpad';

export type Archetype =
  | ArchitectureArchetype
  | DevelopmentArchetype
  | TestingArchetype
  | DeploymentArchetype
  | OperationsArchetype
  | BacklogArchetype
  | NotesArchetype
  | (string & {});

/**
 * Project Categories
 */
export type ProjectCategory = 'active' | 'backlog' | 'notes';

/**
 * Database Models
 */
export interface Project {
  id: string;
  name: string;
  slug: string;
  description?: string;
  category?: ProjectCategory;
  created_at: string; // ISO 8601 string
}

export interface Folder {
  id: string;
  project_id: string;
  name: string;
  stage: LifecycleStage;
  created_at: string; // ISO 8601 string
}

export interface DocumentFrontmatter {
  title?: string;
  status?: 'draft' | 'in_review' | 'approved' | 'superseded' | 'deprecated';
  authors?: string[];
  tags?: string[];
  version?: string;
  superseded_by?: string;
  deciders?: string[];
  date?: string;
  [key: string]: unknown;
}

export interface Document {
  id: string;
  project_id: string;
  folder_id?: string | null;
  title: string;
  stage: LifecycleStage;
  archetype: Archetype;
  frontmatter_json: string;
  content_md: string;
  updated_at: string; // ISO 8601 string
}

export interface DocumentWithParsedFrontmatter extends Omit<Document, 'frontmatter_json'> {
  frontmatter_json: string;
  frontmatter: DocumentFrontmatter;
  attachments?: Attachment[];
}

export interface Attachment {
  id: string;
  document_id: string | null;
  filename: string;
  file_path: string;
  mime_type: string;
  byte_size: number;
  created_at: string; // ISO 8601 string
}

/**
 * Action & Payload Types
 */
export interface CreateProjectInput {
  name: string;
  slug?: string;
  description?: string;
  category?: ProjectCategory;
}

export interface CreateFolderInput {
  project_id: string;
  name: string;
  stage?: LifecycleStage;
}

export interface UpsertDocumentInput {
  id?: string;
  project_id: string;
  folder_id?: string | null;
  title: string;
  stage: LifecycleStage;
  archetype?: Archetype;
  content_md: string;
  frontmatter?: DocumentFrontmatter;
  frontmatter_json?: string;
}

export interface UploadAttachmentResult {
  id: string;
  document_id: string | null;
  filename: string;
  file_path: string;
  mime_type: string;
  byte_size: number;
  url: string;
  markdown_tag: string;
}

export interface ServerActionResult<T> {
  success: boolean;
  data?: T;
  error?: string;
}

/**
 * To-Do Items & Inputs
 */
export interface TodoItem {
  id: string;
  project_id: string;
  folder_id?: string | null;
  document_id?: string | null;
  document_title?: string;
  folder_name?: string;
  section_title?: string;
  text: string;
  completed: boolean;
  source: 'doc_checklist' | 'standalone';
  line_index?: number;
  created_at: string;
  updated_at: string;
}

export interface CreateTodoInput {
  project_id: string;
  folder_id?: string | null;
  document_id?: string | null;
  text: string;
}

export interface UpdateTodoInput {
  id: string;
  text?: string;
  completed?: boolean;
  folder_id?: string | null;
  document_id?: string | null;
}

/**
 * Archive Records
 * Archived tasks and checklists stay in their source document or todo list;
 * these records only hide them from the active To-Do board.
 */
export type ArchiveScope = 'task' | 'checklist';

export interface ArchiveRecord {
  id: string;
  project_id: string;
  document_id?: string | null;
  folder_id?: string | null;
  section_title?: string;
  scope: ArchiveScope;
  target_id: string;
  text?: string;
  archived_at: string;
}

export interface CreateArchiveInput {
  project_id: string;
  document_id?: string | null;
  folder_id?: string | null;
  section_title?: string;
  scope: ArchiveScope;
  target_id: string;
  text?: string;
}
