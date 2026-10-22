export type BlockType =
  | 'heading'
  | 'text'
  | 'flowchart'
  | 'sequence'
  | 'directory_tree'
  | 'checklist'
  | 'table'
  | 'callout'
  | 'masked_env'
  | 'code_snippet'
  | 'image'
  | 'divider';

export interface DocumentBlock {
  id: string;
  type: BlockType;
  title?: string;
  content: string; // Primary text/code content
  meta?: Record<string, any>; // Block-specific metadata (e.g. callout tone, level, items)
}

export interface ChecklistItem {
  id: string;
  text: string;
  completed: boolean;
}

export interface DirectoryNode {
  id: string;
  name: string;
  type: 'folder' | 'file';
  description?: string;
  children?: DirectoryNode[];
}

