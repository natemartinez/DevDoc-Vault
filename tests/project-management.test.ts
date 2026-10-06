import { describe, it, before, after } from 'node:test';
import assert from 'node:assert';
import Database from 'better-sqlite3';
import { runMigrations } from '../lib/db';
import {
  createProject,
  renameProject,
  deleteProject,
  getProjects,
  upsertDocument,
  getDocumentsByProject,
} from '../app/actions/documents';

describe('Project Management (Rename & Delete)', () => {
  let testProjectId: string;

  it('should create a project', async () => {
    const res = await createProject({ name: 'Alpha Migration Service' });
    assert.strictEqual(res.success, true);
    assert.ok(res.data);
    assert.strictEqual(res.data.name, 'Alpha Migration Service');
    assert.ok(res.data.slug.includes('alpha-migration-service'));
    testProjectId = res.data.id;
  });

  it('should rename an existing project and update slug', async () => {
    const res = await renameProject(testProjectId, 'Omega Gateway Core');
    assert.strictEqual(res.success, true);
    assert.ok(res.data);
    assert.strictEqual(res.data.id, testProjectId);
    assert.strictEqual(res.data.name, 'Omega Gateway Core');
    assert.ok(res.data.slug.includes('omega-gateway-core'));

    // Verify fetched projects reflects the renamed name
    const listRes = await getProjects();
    assert.strictEqual(listRes.success, true);
    const found = (listRes.data || []).find((p) => p.id === testProjectId);
    assert.ok(found);
    assert.strictEqual(found.name, 'Omega Gateway Core');
  });

  it('should reject renaming with empty name or invalid ID', async () => {
    const emptyRes = await renameProject(testProjectId, '   ');
    assert.strictEqual(emptyRes.success, false);

    const invalidRes = await renameProject('non-existent-id-999', 'Valid Name');
    assert.strictEqual(invalidRes.success, false);
  });

  it('should attach documents to the project and cascade delete them when project is deleted', async () => {
    // Add a document to the project
    const docRes = await upsertDocument({
      project_id: testProjectId,
      title: 'Migration Playbook',
      stage: 'operations',
      archetype: 'incident_playbook',
      content_md: '# Playbook Content',
    });
    assert.strictEqual(docRes.success, true);
    assert.ok(docRes.data);

    // Verify document exists
    const docsBefore = await getDocumentsByProject(testProjectId);
    assert.strictEqual(docsBefore.success, true);
    assert.strictEqual(docsBefore.data?.length, 1);

    // Delete project
    const deleteRes = await deleteProject(testProjectId);
    assert.strictEqual(deleteRes.success, true);
    assert.strictEqual(deleteRes.data?.deleted, true);

    // Verify project is gone
    const listAfter = await getProjects();
    const stillExists = (listAfter.data || []).some((p) => p.id === testProjectId);
    assert.strictEqual(stillExists, false);

    // Verify associated documents are also cascade deleted
    const docsAfter = await getDocumentsByProject(testProjectId);
    assert.strictEqual(docsAfter.data?.length, 0);
  });
});
