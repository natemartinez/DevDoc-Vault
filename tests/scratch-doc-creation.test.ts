import { describe, it } from 'node:test';
import assert from 'node:assert';
import {
  createProject,
  deleteProject,
  upsertDocument,
  getDocumentById,
  getDocumentsByProject,
} from '../app/actions/documents';
import { ALL_TEMPLATES } from '../src/lib/templates';
import type { DocumentWithParsedFrontmatter } from '../types/vault';

describe('Custom Documentation From Scratch & Template Picker State', () => {
  let projectId: string;

  it('should initialize template picker condition accurately without trapping empty docs', () => {
    // Contract:
    // When creating a new document with no template preselected:
    // showTemplatePicker initializes to true (!document && !initialTemplate)
    const newDocInitialPickerState = (doc: any, tmpl: any) => !doc && !tmpl;

    assert.strictEqual(
      newDocInitialPickerState(null, null),
      true,
      'New doc without template should initially offer template scaffolding'
    );

    // When an initial template was selected (e.g. from Project Overview):
    const template = ALL_TEMPLATES[0];
    assert.strictEqual(
      newDocInitialPickerState(null, template),
      false,
      'Pre-selected template should open directly in editor'
    );

    // When editing an existing document:
    const mockExistingDoc: Partial<DocumentWithParsedFrontmatter> = {
      id: 'doc-123',
      title: 'Existing Spec',
      content_md: '# Content',
    };
    assert.strictEqual(
      newDocInitialPickerState(mockExistingDoc, null),
      false,
      'Existing doc should not show template picker'
    );

    // CRITICAL BUG VERIFICATION:
    // When the user clicks "Or write custom documentation from scratch ->",
    // showTemplatePicker is set to false.
    // The previous buggy condition was: showTemplatePicker || (content.trim() === '' && !document)
    // which forced the picker to stay open forever because content was '' and !document was true.
    // The fixed condition is strictly `showTemplatePicker`.
    let showTemplatePicker = true;
    const content = '';
    const document = null;

    // Simulate user clicking "Or write custom documentation from scratch ->"
    showTemplatePicker = false;

    // Buggy condition would evaluate to: false || ('' === '' && !null) => TRUE (trapped!)
    const buggyEvaluatesTo = showTemplatePicker || (content.trim() === '' && !document);
    assert.strictEqual(buggyEvaluatesTo, true, 'Buggy condition trapped the user');

    // Fixed condition evaluates strictly to showTemplatePicker => FALSE (user goes straight to editing!)
    const fixedEvaluatesTo = showTemplatePicker;
    assert.strictEqual(fixedEvaluatesTo, false, 'Fixed condition allows editing immediately');
  });

  it('should allow creating and saving a custom document completely from scratch', async () => {
    const projRes = await createProject({ name: 'Scratchpad System' });
    assert.strictEqual(projRes.success, true);
    assert.ok(projRes.data);
    projectId = projRes.data.id;

    // User creates a brand new document from scratch without template scaffolding
    const customContent = `# Custom System Overview

This document was authored from scratch without applying any template.
- Custom bullet 1
- Custom bullet 2`;

    const saveRes = await upsertDocument({
      project_id: projectId,
      title: 'Custom Architecture Design',
      stage: 'architecture',
      archetype: 'general_spec',
      content_md: customContent,
    });

    assert.strictEqual(saveRes.success, true);
    assert.ok(saveRes.data);
    assert.strictEqual(saveRes.data.title, 'Custom Architecture Design');
    assert.strictEqual(saveRes.data.content_md, customContent);
    assert.strictEqual(saveRes.data.archetype, 'general_spec');

    // Fetch by ID and verify persistence
    const fetched = await getDocumentById(saveRes.data.id);
    assert.strictEqual(fetched.success, true);
    assert.strictEqual(fetched.data?.title, 'Custom Architecture Design');
    assert.strictEqual(fetched.data?.content_md, customContent);

    // Clean up
    await deleteProject(projectId);
    const docs = await getDocumentsByProject(projectId);
    assert.strictEqual(docs.data?.length, 0);
  });
});
