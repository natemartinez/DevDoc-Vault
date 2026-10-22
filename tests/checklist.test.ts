import { describe, it } from 'node:test';
import assert from 'node:assert';
import {
  getSubtreeEnd,
  moveSubtree,
  parseChecklist,
  removeChecklistItem,
  serializeChecklist,
  shiftSubtree,
} from '../src/lib/checklist';

describe('Checklist item hierarchy', () => {
  it('parses and serializes nested checklist items', () => {
    const markdown = [
      '- [ ] Parent',
      '  - [x] Child',
      '    - [ ] Grandchild',
      '- [ ] Sibling',
    ].join('\n');

    const items = parseChecklist(markdown);
    assert.strictEqual(items.length, 4);
    assert.deepStrictEqual(
      items.map((item) => item.indent),
      [0, 2, 4, 0]
    );
    assert.strictEqual(items[1].completed, true);
    assert.strictEqual(serializeChecklist(items), markdown);
  });

  it('preserves in-progress whitespace while renaming', () => {
    const items = parseChecklist('- [ ] New ');
    assert.strictEqual(items[0].text, 'New ');
    assert.strictEqual(serializeChecklist(items), '- [ ] New ');
  });

  it('finds the full subtree of a parent item', () => {
    const items = parseChecklist(
      ['- [ ] Parent', '  - [ ] Child', '    - [ ] Grandchild', '- [ ] Sibling'].join('\n')
    );
    assert.strictEqual(getSubtreeEnd(items, 0), 2);
  });

  it('moves a parent and all descendants when reordering', () => {
    const items = parseChecklist(
      ['- [ ] A', '  - [ ] A1', '  - [ ] A2', '- [ ] B', '  - [ ] B1'].join('\n')
    );

    const moved = moveSubtree(items, 0, 3, 'after');
    assert.deepStrictEqual(
      moved.map((item) => item.text),
      ['B', 'B1', 'A', 'A1', 'A2']
    );
    assert.deepStrictEqual(
      moved.map((item) => item.indent),
      [0, 2, 0, 2, 2]
    );
  });

  it('reparents an item when dropping it on a different level', () => {
    const items = parseChecklist(
      ['- [ ] A', '  - [ ] A1', '  - [ ] A2', '- [ ] B'].join('\n')
    );

    const moved = moveSubtree(items, 1, 3, 'before');
    assert.deepStrictEqual(
      moved.map((item) => item.text),
      ['A', 'A2', 'A1', 'B']
    );
    assert.deepStrictEqual(
      moved.map((item) => item.indent),
      [0, 2, 0, 0]
    );
  });

  it('indents and outdents a whole subtree', () => {
    const items = parseChecklist(
      ['- [ ] A', '  - [ ] A1', '    - [ ] A1a', '- [ ] B'].join('\n')
    );

    const indented = shiftSubtree(items, 1, 2);
    assert.deepStrictEqual(
      indented.map((item) => item.indent),
      [0, 4, 6, 0]
    );

    const outdented = shiftSubtree(items, 1, -2);
    assert.deepStrictEqual(
      outdented.map((item) => item.indent),
      [0, 0, 2, 0]
    );
  });

  it('promotes children when their parent is deleted', () => {
    const items = parseChecklist(
      ['- [ ] A', '  - [ ] A1', '    - [ ] A1a', '- [ ] B'].join('\n')
    );

    const remaining = removeChecklistItem(items, 0);
    assert.deepStrictEqual(
      remaining.map((item) => item.text),
      ['A1', 'A1a', 'B']
    );
    assert.deepStrictEqual(
      remaining.map((item) => item.indent),
      [0, 2, 0]
    );
  });
});
