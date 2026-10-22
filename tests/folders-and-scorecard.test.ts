import { describe, it } from 'node:test';
import assert from 'node:assert';
import {
  createProject,
  renameProject,
  deleteProject,
  getProjects,
  createFolder,
  getFoldersByProject,
  renameFolder,
  deleteFolder,
  upsertDocument,
  getDocumentsByProject,
  getDocumentById,
} from '../app/actions/documents';

describe('Folder Organization & Dynamic Project Telemetry', () => {
  let testProjectId: string;
  let folderAId: string;
  let folderBId: string;
  let docId: string;

  it('should create a project with a custom description', async () => {
    const res = await createProject({
      name: 'Cloud Native Telemetry Mesh',
      description: 'Distributed trace aggregation and SLO latency monitoring pipeline.',
    });
    assert.strictEqual(res.success, true);
    assert.ok(res.data);
    assert.strictEqual(res.data.name, 'Cloud Native Telemetry Mesh');
    assert.strictEqual(
      res.data.description,
      'Distributed trace aggregation and SLO latency monitoring pipeline.'
    );
    testProjectId = res.data.id;
  });

  it('should update project name and description', async () => {
    const res = await renameProject(
      testProjectId,
      'Cloud Native Telemetry Core',
      'Updated architecture description for multi-cluster trace aggregation.'
    );
    assert.strictEqual(res.success, true);
    assert.ok(res.data);
    assert.strictEqual(res.data.name, 'Cloud Native Telemetry Core');
    assert.strictEqual(
      res.data.description,
      'Updated architecture description for multi-cluster trace aggregation.'
    );

    // Verify fetched projects reflects updated description
    const listRes = await getProjects();
    assert.strictEqual(listRes.success, true);
    const found = (listRes.data || []).find((p) => p.id === testProjectId);
    assert.ok(found);
    assert.strictEqual(found.name, 'Cloud Native Telemetry Core');
    assert.strictEqual(
      found.description,
      'Updated architecture description for multi-cluster trace aggregation.'
    );
  });

  it('should create folders inside the project', async () => {
    const f1 = await createFolder({
      project_id: testProjectId,
      name: 'Ingestion Subsystem',
      stage: 'development',
    });
    assert.strictEqual(f1.success, true);
    assert.ok(f1.data);
    assert.strictEqual(f1.data.name, 'Ingestion Subsystem');
    assert.strictEqual(f1.data.project_id, testProjectId);
    assert.strictEqual(f1.data.stage, 'development');
    folderAId = f1.data.id;

    const f2 = await createFolder({
      project_id: testProjectId,
      name: 'Storage Tier',
      stage: 'architecture',
    });
    assert.strictEqual(f2.success, true);
    assert.ok(f2.data);
    assert.strictEqual(f2.data.name, 'Storage Tier');
    assert.strictEqual(f2.data.stage, 'architecture');
    folderBId = f2.data.id;

    // Verify folder listing
    const list = await getFoldersByProject(testProjectId);
    assert.strictEqual(list.success, true);
    assert.strictEqual(list.data?.length, 2);
  });

  it('should rename a folder and move it to another lifecycle stage', async () => {
    const res = await renameFolder(folderAId, 'High-Throughput Ingestion Subsystem', 'testing');
    assert.strictEqual(res.success, true);
    assert.ok(res.data);
    assert.strictEqual(res.data.name, 'High-Throughput Ingestion Subsystem');
    assert.strictEqual(res.data.stage, 'testing');

    const list = await getFoldersByProject(testProjectId);
    const renamed = (list.data || []).find((f) => f.id === folderAId);
    assert.strictEqual(renamed?.name, 'High-Throughput Ingestion Subsystem');
    assert.strictEqual(renamed?.stage, 'testing');
  });

  it('should create and assign documents to folders', async () => {
    const docRes = await upsertDocument({
      project_id: testProjectId,
      folder_id: folderAId,
      title: 'Kafka Consumer Partitioning Strategy',
      stage: 'architecture',
      archetype: 'adr',
      content_md: '# ADR: Consumer Partitioning\nDecisions on consumer groups.',
    });
    assert.strictEqual(docRes.success, true);
    assert.ok(docRes.data);
    assert.strictEqual(docRes.data.folder_id, folderAId);
    docId = docRes.data.id;

    // Verify getDocumentById returns folder_id
    const fetchDoc = await getDocumentById(docId);
    assert.strictEqual(fetchDoc.success, true);
    assert.strictEqual(fetchDoc.data?.folder_id, folderAId);

    // Verify getDocumentsByProject returns folder_id
    const docs = await getDocumentsByProject(testProjectId);
    const foundDoc = (docs.data || []).find((d) => d.id === docId);
    assert.strictEqual(foundDoc?.folder_id, folderAId);
  });

  it('should safely unlink documents when a folder is deleted', async () => {
    // Delete folderAId
    const delRes = await deleteFolder(folderAId);
    assert.strictEqual(delRes.success, true);

    // Verify folder is gone from list
    const list = await getFoldersByProject(testProjectId);
    assert.strictEqual(list.data?.some((f) => f.id === folderAId), false);
    assert.strictEqual(list.data?.length, 1); // folderBId still exists

    // Verify document was NOT deleted, but unlinked to null
    const docAfter = await getDocumentById(docId);
    assert.strictEqual(docAfter.success, true);
    assert.ok(docAfter.data);
    assert.strictEqual(docAfter.data.title, 'Kafka Consumer Partitioning Strategy');
    assert.strictEqual(docAfter.data.folder_id, null);
  });

  it('should clean up folders and documents when project is deleted', async () => {
    const delProj = await deleteProject(testProjectId);
    assert.strictEqual(delProj.success, true);

    // Folders should be cascade deleted
    const foldersAfter = await getFoldersByProject(testProjectId);
    assert.strictEqual(foldersAfter.data?.length, 0);

    // Documents should be cascade deleted
    const docsAfter = await getDocumentsByProject(testProjectId);
    assert.strictEqual(docsAfter.data?.length, 0);
  });
});
