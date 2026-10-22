import { describe, it } from 'node:test';
import assert from 'node:assert';
import { parseTable, serializeTable, stripDelimiterPadding } from '../src/lib/table';

describe('Table parsing and editing', () => {
  const base = [
    '| Metric | Option A | Option B |',
    '| :--- | :--- | :--- |',
    '| Latency | Fast | Moderate |',
  ].join('\n');

  it('parses delimiter padding without leaking it into cell values', () => {
    const parsed = parseTable(base);
    assert.deepStrictEqual(parsed.headers, ['Metric', 'Option A', 'Option B']);
    assert.deepStrictEqual(parsed.rows, [['Latency', 'Fast', 'Moderate']]);
  });

  it('preserves a trailing space typed into a non-first column title', () => {
    const parsed = parseTable(base);
    const headers = [...parsed.headers];
    headers[1] = 'Option A ';

    const serialized = serializeTable(headers, parsed.rows);
    const reparsed = parseTable(serialized);

    assert.strictEqual(reparsed.headers[1], 'Option A ');
    assert.notStrictEqual(reparsed.headers[1], 'OptionA');
  });

  it('preserves trailing spaces in any column and in body cells', () => {
    const parsed = parseTable(base);
    const headers = ['Metric ', 'Option A ', 'Option B '];
    const rows = [['Latency ', 'Fast ', 'Moderate ']];

    const reparsed = parseTable(serializeTable(headers, rows));
    assert.deepStrictEqual(reparsed.headers, headers);
    assert.deepStrictEqual(reparsed.rows, rows);
  });

  it('keeps empty cells empty after a round-trip', () => {
    const serialized = serializeTable(['A', 'B'], [['', 'x']]);
    const reparsed = parseTable(serialized);
    assert.deepStrictEqual(reparsed.rows, [['', 'x']]);
  });

  it('strips exactly one delimiter pad from a cell', () => {
    assert.strictEqual(stripDelimiterPadding(' Value '), 'Value');
    assert.strictEqual(stripDelimiterPadding(' Value  '), 'Value ');
    assert.strictEqual(stripDelimiterPadding('  '), '');
    assert.strictEqual(stripDelimiterPadding('   '), ' ');
  });
});
