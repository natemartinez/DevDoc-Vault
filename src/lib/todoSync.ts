import type {
  ArchiveRecord,
  DocumentWithParsedFrontmatter,
  Folder,
  TodoItem,
} from '@/types/vault';

function hashString(value: string): string {
  let hash = 0;
  for (let i = 0; i < value.length; i++) {
    hash = (hash << 5) - hash + value.charCodeAt(i);
    hash |= 0;
  }
  return Math.abs(hash).toString(36);
}

export function normalizeSectionTitle(sectionTitle?: string): string {
  return (sectionTitle || 'General Tasks').trim().toLowerCase().replace(/\s+/g, ' ');
}

export function getChecklistArchiveTarget(
  documentId: string,
  sectionTitle?: string
): string {
  return `${documentId}::${normalizeSectionTitle(sectionTitle)}`;
}

export function isTodoArchived(todo: TodoItem, archives: ArchiveRecord[]): boolean {
  if (
    archives.some(
      (archive) => archive.scope === 'task' && archive.target_id === todo.id
    )
  ) {
    return true;
  }
  if (todo.source === 'doc_checklist' && todo.document_id) {
    const checklistTarget = getChecklistArchiveTarget(
      todo.document_id,
      todo.section_title
    );
    return archives.some(
      (archive) =>
        archive.scope === 'checklist' && archive.target_id === checklistTarget
    );
  }
  return false;
}

/**
 * Extracts all actionable checklist items from an array of documents,
 * associating each task with its source document and component folder.
 */
export function extractTodosFromDocuments(
  documents: DocumentWithParsedFrontmatter[],
  folders: Folder[] = []
): TodoItem[] {
  const folderMap = new Map<string, string>();
  folders.forEach((f) => folderMap.set(f.id, f.name));

  const todos: TodoItem[] = [];

  for (const doc of documents) {
    if (!doc.content_md) continue;

    const lines = doc.content_md.split(/\r?\n/);
    const folderName = doc.folder_id ? folderMap.get(doc.folder_id) : undefined;
    const occurrenceCounts = new Map<string, number>();
    let currentSection = '';

    lines.forEach((line, lineIndex) => {
      // Track headings as section titles
      const headingMatch = line.match(/^#{1,4}\s+(.*)$/);
      if (headingMatch) {
        currentSection = headingMatch[1].trim();
      }

      // Match - [ ] / - [x] or 1. [ ] / 1. **[ ]**
      const match = line.match(/^(\s*(?:[-*+]|\d+\.)\s+(?:\*\*)?\[([ xX])\](?:\*\*)?)\s*(.*)$/);
      if (match) {
        const isCompleted = match[2].toLowerCase() === 'x';
        const taskText = match[3].trim();

        if (taskText) {
          const stableKey = `${normalizeSectionTitle(currentSection)}|${taskText
            .toLowerCase()
            .replace(/\s+/g, ' ')}`;
          const occurrence = occurrenceCounts.get(stableKey) || 0;
          occurrenceCounts.set(stableKey, occurrence + 1);

          todos.push({
            id: `doc_${doc.id}_${hashString(`${stableKey}|${occurrence}`)}`,
            project_id: doc.project_id,
            document_id: doc.id,
            document_title: doc.title || 'Untitled Document',
            folder_id: doc.folder_id || null,
            folder_name: folderName,
            section_title: currentSection || undefined,
            text: taskText,
            completed: isCompleted,
            source: 'doc_checklist',
            line_index: lineIndex,
            created_at: doc.updated_at || new Date().toISOString(),
            updated_at: doc.updated_at || new Date().toISOString(),
          });
        }
      }
    });
  }

  return todos;
}

const CHECKLIST_LINE_REGEX = /^(\s*(?:[-*+]|\d+\.)\s+(?:\*\*)?\[)([ xX])(\](?:\*\*)?\s*)(.*)$/;

/**
 * Patches a document's markdown content when a task item is toggled or edited,
 * ensuring the document stays the Single Source of Truth (SSOT).
 */
export function patchDocumentChecklist(
  contentMd: string,
  targetLineIndex: number | undefined,
  targetText: string,
  newCompleted: boolean,
  newText?: string
): string {
  const lines = contentMd.split(/\r?\n/);

  // Strategy 1: Check if targetLineIndex matches directly
  if (
    typeof targetLineIndex === 'number' &&
    targetLineIndex >= 0 &&
    targetLineIndex < lines.length
  ) {
    const candidate = lines[targetLineIndex];
    const match = candidate.match(CHECKLIST_LINE_REGEX);
    if (match) {
      const mark = newCompleted ? 'x' : ' ';
      const finalText = newText !== undefined ? newText.trim() : match[4];
      lines[targetLineIndex] = `${match[1]}${mark}${match[3]}${finalText}`;
      return lines.join('\n');
    }
  }

  // Strategy 2: If line shifted, search for the line containing targetText
  const cleanTarget = targetText.trim().toLowerCase();
  for (let i = 0; i < lines.length; i++) {
    const candidate = lines[i];
    const match = candidate.match(CHECKLIST_LINE_REGEX);
    if (match && match[4].trim().toLowerCase() === cleanTarget) {
      const mark = newCompleted ? 'x' : ' ';
      const finalText = newText !== undefined ? newText.trim() : match[4];
      lines[i] = `${match[1]}${mark}${match[3]}${finalText}`;
      return lines.join('\n');
    }
  }

  // If not found, return content unmodified
  return contentMd;
}

/**
 * Removes a checklist task line from a document's markdown content.
 */
export function removeTaskFromDocument(
  contentMd: string,
  targetLineIndex: number | undefined,
  targetText: string
): string {
  const lines = contentMd.split(/\r?\n/);
  const checklistPrefixRegex = /^\s*(?:[-*+]|\d+\.)\s+(?:\*\*)?\[[ xX]\]/;

  // Strategy 1: exact line index
  if (
    typeof targetLineIndex === 'number' &&
    targetLineIndex >= 0 &&
    targetLineIndex < lines.length
  ) {
    const candidate = lines[targetLineIndex];
    if (checklistPrefixRegex.test(candidate)) {
      lines.splice(targetLineIndex, 1);
      return lines.join('\n');
    }
  }

  // Strategy 2: search by text
  const cleanTarget = targetText.trim().toLowerCase();
  for (let i = 0; i < lines.length; i++) {
    const candidate = lines[i];
    const match = candidate.match(/^(\s*(?:[-*+]|\d+\.)\s+(?:\*\*)?\[[ xX]\](?:\*\*)?\s*)(.*)$/);
    if (match && match[2].trim().toLowerCase() === cleanTarget) {
      lines.splice(i, 1);
      return lines.join('\n');
    }
  }

  return contentMd;
}

