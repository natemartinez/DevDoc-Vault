import { describe, it } from 'node:test';
import assert from 'node:assert';
import {
  createProject,
  deleteProject,
  upsertDocument,
} from '../app/actions/documents';
import {
  getArchivesByProject,
  createArchive,
  createArchives,
  deleteArchive,
} from '../app/actions/archives';

describe('Archived To-Do tasks and checklists', () => {
  let projectId: string;
  let documentId: string;

  it('creates a project and document for archive fixtures', async () => {
    const project = await createProject({ name: 'Archive Feature Verification' });
    assert.strictEqual(project.success, true);
    assert.ok(project.data);
    projectId = project.data.id;

    const doc = await upsertDocument({
      project_id: projectId,
      title: 'Archive Checklist',
      stage: 'backlog',
      archetype: 'roadmap_epic',
      content_md: '# Tasks\n\n- [x] Completed task\n- [ ] Active task\n',
    });
    assert.strictEqual(doc.success, true);
    assert.ok(doc.data);
    documentId = doc.data.id;
  });

  it('archives a task without deleting it from the document', async () => {
    const result = await createArchive({
      project_id: projectId,
      document_id: documentId,
      section_title: 'Tasks',
      scope: 'task',
      target_id: 'doc_task_stable_1',
      text: 'Completed task',
    });
    assert.strictEqual(result.success, true);
    assert.ok(result.data);
    assert.strictEqual(result.data.scope, 'task');
    assert.strictEqual(result.data.target_id, 'doc_task_stable_1');

    const list = await getArchivesByProject(projectId);
    assert.strictEqual(list.success, true);
    assert.strictEqual(list.data?.length, 1);
  });

  it('does not duplicate an archive record for the same target', async () => {
    const result = await createArchive({
      project_id: projectId,
      document_id: documentId,
      section_title: 'Tasks',
      scope: 'task',
      target_id: 'doc_task_stable_1',
      text: 'Completed task',
    });
    assert.strictEqual(result.success, true);

    const list = await getArchivesByProject(projectId);
    assert.strictEqual(list.data?.length, 1);
  });

  it('archives a whole checklist and bulk-archives completed tasks', async () => {
    const checklist = await createArchive({
      project_id: projectId,
      document_id: documentId,
      section_title: 'Tasks',
      scope: 'checklist',
      target_id: `${documentId}::tasks`,
    });
    assert.strictEqual(checklist.success, true);
    assert.strictEqual(checklist.data?.scope, 'checklist');

    const bulk = await createArchives([
      {
        project_id: projectId,
        document_id: documentId,
        section_title: 'Tasks',
        scope: 'task',
        target_id: 'doc_task_stable_2',
        text: 'Another completed task',
      },
      {
        project_id: projectId,
        scope: 'task',
        target_id: 'standalone_task_1',
        text: 'Standalone task',
      },
    ]);
    assert.strictEqual(bulk.success, true);
    assert.strictEqual(bulk.data?.length, 2);

    const list = await getArchivesByProject(projectId);
    assert.strictEqual(list.data?.length, 4);
  });

  it('restores an archive by deleting its record', async () => {
    const list = await getArchivesByProject(projectId);
    const target = list.data?.find((archive) => archive.scope === 'task');
    assert.ok(target);

    const restored = await deleteArchive(target.id);
    assert.strictEqual(restored.success, true);

    const after = await getArchivesByProject(projectId);
    assert.strictEqual(after.data?.length, 3);
  });

  it('cascades archive cleanup when the project is deleted', async () => {
    const deleted = await deleteProject(projectId);
    assert.strictEqual(deleted.success, true);

    const after = await getArchivesByProject(projectId);
    assert.strictEqual(after.success, true);
    assert.strictEqual(after.data?.length, 0);
  });
});
