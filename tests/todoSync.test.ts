import { describe, it } from 'node:test';
import assert from 'node:assert';
import {
  extractTodosFromDocuments,
  getChecklistArchiveTarget,
  isTodoArchived,
} from '../src/lib/todoSync';
import type { ArchiveRecord, DocumentWithParsedFrontmatter } from '../types/vault';

function makeDoc(id: string, content_md: string): DocumentWithParsedFrontmatter {
  return {
    id,
    project_id: 'project-1',
    folder_id: null,
    title: `Document ${id}`,
    stage: 'backlog',
    archetype: 'roadmap_epic',
    frontmatter_json: '{}',
    frontmatter: {},
    content_md,
    updated_at: '2026-10-20T00:00:00.000Z',
  };
}

describe('To-Do checklist extraction and archive matching', () => {
  it('keeps document checklist IDs stable when earlier lines shift', () => {
    const base = makeDoc(
      'doc-1',
      '## Section A\n- [x] Task one\n- [ ] Task two\n'
    );
    const shifted = makeDoc(
      'doc-1',
      '## Intro\n\nSome context.\n\n## Section A\n- [x] Task one\n- [ ] Task two\n'
    );

    const baseTodos = extractTodosFromDocuments([base]);
    const shiftedTodos = extractTodosFromDocuments([shifted]);

    assert.deepStrictEqual(
      baseTodos.map((todo) => todo.id),
      shiftedTodos.map((todo) => todo.id)
    );
  });

  it('gives duplicate task text in the same section distinct stable IDs', () => {
    const doc = makeDoc(
      'doc-1',
      '## Section A\n- [ ] Repeat\n- [ ] Repeat\n'
    );
    const todos = extractTodosFromDocuments([doc]);

    assert.strictEqual(todos.length, 2);
    assert.notStrictEqual(todos[0].id, todos[1].id);
  });

  it('matches archived tasks and archived checklists', () => {
    const doc = makeDoc(
      'doc-1',
      '## Section A\n- [x] Done task\n'
    );
    const [todo] = extractTodosFromDocuments([doc]);

    const taskArchive: ArchiveRecord = {
      id: 'archive-1',
      project_id: 'project-1',
      document_id: 'doc-1',
      section_title: 'Section A',
      scope: 'task',
      target_id: todo.id,
      text: todo.text,
      archived_at: '2026-10-20T00:00:00.000Z',
    };

    assert.strictEqual(isTodoArchived(todo, [taskArchive]), true);
    assert.strictEqual(isTodoArchived(todo, [{
      ...taskArchive,
      id: 'archive-2',
      scope: 'checklist',
      target_id: getChecklistArchiveTarget('doc-1', 'Section A'),
    }]), true);
    assert.strictEqual(isTodoArchived(todo, []), false);
  });
});
