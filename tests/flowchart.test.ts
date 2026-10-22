import { describe, it } from 'node:test';
import assert from 'node:assert';
import {
  applyFlowchartDescriptions,
  createFlowchartNodeId,
  extractFlowchartNodes,
  isFlowchartChart,
  parseFlowchartModel,
  serializeFlowchartModel,
  updateFlowchartDescription,
} from '../src/lib/flowchart';

const CHART = `graph TD
    A[Client Request] --> B{Valid Auth Token?}
    B -->|Yes| C[Execute API Handler]
    B -->|No| D[Return 401 Unauthorized]
    C --> E[(SQLite DB)]
    E --> F([200 OK Response])`;

describe('Flowchart flow point descriptions', () => {
  it('detects flowchart charts and common node shapes', () => {
    assert.strictEqual(isFlowchartChart(CHART), true);

    const nodes = extractFlowchartNodes(CHART);
    assert.deepStrictEqual(
      nodes.map((node) => [node.id, node.label]),
      [
        ['A', 'Client Request'],
        ['B', 'Valid Auth Token?'],
        ['C', 'Execute API Handler'],
        ['D', 'Return 401 Unauthorized'],
        ['E', 'SQLite DB'],
        ['F', '200 OK Response'],
      ]
    );
  });

  it('adds and removes description comments', () => {
    const withDescription = updateFlowchartDescription(CHART, 'C', 'Runs the authenticated handler');
    assert.ok(withDescription.includes('%% desc C: Runs the authenticated handler'));

    const nodes = extractFlowchartNodes(withDescription);
    assert.strictEqual(
      nodes.find((node) => node.id === 'C')?.description,
      'Runs the authenticated handler'
    );

    const removed = updateFlowchartDescription(withDescription, 'C', '');
    assert.ok(!removed.includes('%% desc C:'));
  });

  it('preserves in-progress trailing spaces in descriptions', () => {
    const updated = updateFlowchartDescription(CHART, 'A', 'In progress ');
    assert.strictEqual(
      extractFlowchartNodes(updated).find((node) => node.id === 'A')?.description,
      'In progress '
    );
  });

  it('injects descriptions beneath node labels for rendering', () => {
    const withDescriptions = updateFlowchartDescription(CHART, 'C', 'Runs the authenticated handler');
    const rendered = applyFlowchartDescriptions(withDescriptions);

    assert.ok(
      rendered.includes(
        'C["Execute API Handler<br/><i class=mermaid-node-desc>'
      )
    );
    assert.ok(rendered.includes('Runs the authenticated handler'));
    assert.ok(rendered.includes('-->|Yes|'));
  });

  it('supports quoted labels and escapes description HTML', () => {
    const chart = `graph LR
    A["Parser [draft]"] --> B[Output]`;
    const withDescriptions = updateFlowchartDescription(
      chart,
      'A',
      '<b>unsafe</b> [draft]'
    );
    const rendered = applyFlowchartDescriptions(withDescriptions);

    assert.ok(rendered.includes('A["Parser [draft]<br/><i class=mermaid-node-desc>'));
    assert.ok(rendered.includes('&lt;b&gt;unsafe&lt;/b&gt; &#91;draft&#93;'));
    assert.ok(!rendered.includes('<b>unsafe</b>'));
  });

  it('ignores node-like text inside edge labels', () => {
    const chart = `graph LR
    A[Start] -->|B[not a node]| C[Real Node]`;
    const nodes = extractFlowchartNodes(chart);
    assert.deepStrictEqual(
      nodes.map((node) => node.id),
      ['A', 'C']
    );
  });

  it('leaves non-flowchart diagrams unchanged', () => {
    const chart = `sequenceDiagram
    User->>App: Save
    App-->>User: Saved`;
    assert.strictEqual(isFlowchartChart(chart), false);
    assert.deepStrictEqual(extractFlowchartNodes(chart), []);
    assert.strictEqual(
      applyFlowchartDescriptions(updateFlowchartDescription(chart, 'User', 'x')),
      updateFlowchartDescription(chart, 'User', 'x')
    );
  });
});

describe('Visual flowchart builder model', () => {
  it('parses nodes, shapes, edges, and direction from a flowchart', () => {
    const model = parseFlowchartModel(CHART);
    assert.ok(model);
    assert.strictEqual(model.direction, 'TD');
    assert.deepStrictEqual(
      model.nodes.map((node) => node.shape),
      ['rect', 'decision', 'rect', 'rect', 'database', 'stadium']
    );
    assert.deepStrictEqual(
      model.edges.map((edge) => [edge.from, edge.to, edge.label, edge.style]),
      [
        ['A', 'B', '', 'arrow'],
        ['B', 'C', 'Yes', 'arrow'],
        ['B', 'D', 'No', 'arrow'],
        ['C', 'E', '', 'arrow'],
        ['E', 'F', '', 'arrow'],
      ]
    );
    assert.strictEqual(model.hasAdvancedSyntax, false);
  });

  it('round-trips a builder model with new nodes and descriptions', () => {
    const model = parseFlowchartModel(CHART);
    assert.ok(model);

    const serialized = serializeFlowchartModel({
      ...model,
      nodes: [
        ...model.nodes,
        {
          id: createFlowchartNodeId(model.nodes),
          label: 'New step',
          shape: 'rounded',
          description: 'Runs after the response is returned',
        },
      ],
    });

    const reparsed = parseFlowchartModel(serialized);
    assert.ok(reparsed);
    assert.strictEqual(reparsed.nodes.length, model.nodes.length + 1);
    assert.strictEqual(
      reparsed.nodes.find((node) => node.id === 'n1')?.shape,
      'rounded'
    );
    assert.strictEqual(
      reparsed.nodes.find((node) => node.id === 'n1')?.description,
      'Runs after the response is returned'
    );
  });

  it('parses connection styles and labels', () => {
    const model = parseFlowchartModel(`graph LR
    A[Start] -.->|Async| B{Check}
    B --- C[(Store)]
    C ==> D([Done])`);
    assert.ok(model);
    assert.deepStrictEqual(
      model.edges.map((edge) => edge.style),
      ['dotted', 'line', 'thick']
    );
    assert.strictEqual(model.edges[0].label, 'Async');
  });

  it('detects advanced flowcharts and leaves them to Advanced Code', () => {
    const model = parseFlowchartModel(`graph TD
    subgraph Group
      A[Step] --> B[Next]
    end`);
    assert.ok(model);
    assert.strictEqual(model.hasAdvancedSyntax, true);
  });

  it('preserves labels with quotes and brackets through serialization', () => {
    const serialized = serializeFlowchartModel({
      direction: 'TD',
      nodes: [
        { id: 'n1', label: 'Special [label]', shape: 'rect' },
        { id: 'n2', label: 'He said "yes"', shape: 'rounded' },
      ],
      edges: [],
      hasAdvancedSyntax: false,
    });
    const model = parseFlowchartModel(serialized);
    assert.ok(model);
    assert.strictEqual(model.nodes[0].label, 'Special [label]');
    assert.strictEqual(model.nodes[1].label, 'He said "yes"');
  });

  it('generates the next available readable node id', () => {
    assert.strictEqual(
      createFlowchartNodeId([
        { id: 'n1', label: 'One', shape: 'rect' },
        { id: 'n2', label: 'Two', shape: 'rect' },
      ]),
      'n3'
    );
    assert.strictEqual(
      createFlowchartNodeId([{ id: 'foo', label: 'Foo', shape: 'rect' }]),
      'n1'
    );
  });
});
