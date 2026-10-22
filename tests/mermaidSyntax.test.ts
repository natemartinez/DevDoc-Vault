import { before, describe, it } from 'node:test';
import assert from 'node:assert';
import { JSDOM } from 'jsdom';
import {
  applyFlowchartDescriptions,
  serializeFlowchartModel,
  type FlowchartModel,
  type FlowchartNodeShape,
} from '../src/lib/flowchart';

let mermaid: any;

before(async () => {
  const dom = new JSDOM('<!doctype html><html><body></body></html>', {
    pretendToBeVisual: true,
  });
  const win = dom.window as any;
  const g = globalThis as any;

  g.window = win;
  g.document = win.document;
  g.DOMParser = win.DOMParser;
  g.XMLSerializer = win.XMLSerializer;
  g.Element = win.Element;
  g.HTMLElement = win.HTMLElement;
  g.SVGElement = win.SVGElement;
  g.getComputedStyle = win.getComputedStyle.bind(win);
  win.matchMedia = () => ({
    matches: false,
    addEventListener: () => {},
    removeEventListener: () => {},
  });

  mermaid = (await import('mermaid')).default;
  mermaid.initialize({
    startOnLoad: false,
    securityLevel: 'loose',
    theme: 'neutral',
  });
});

describe('Mermaid 12 syntax compatibility', () => {
  it('parses builder output with special characters in every node shape', async () => {
    const shapes: FlowchartNodeShape[] = [
      'rect',
      'rounded',
      'decision',
      'database',
      'stadium',
      'circle',
      'subroutine',
      'hexagon',
      'parallelogram',
      'asymmetric',
    ];

    const nodes = shapes.map((shape, index) => ({
      id: `n${index + 1}`,
      label: `--start [draft] (${index}) {x} | pipe`,
      shape,
      description:
        'Uses (paren) [bracket] {brace} | pipe & amp # hash ; semi',
    }));

    const model: FlowchartModel = {
      direction: 'TD',
      nodes,
      edges: shapes.map((_, index) => ({
        id: `e${index}`,
        from: 'n1',
        to: `n${index + 1}`,
        label: '[brackets] {braces} (paren) | pipe & amp',
        style: (['arrow', 'line', 'dotted', 'thick'] as const)[index % 4],
      })),
      hasAdvancedSyntax: false,
    };

    const chart = applyFlowchartDescriptions(serializeFlowchartModel(model));
    await assert.doesNotReject(mermaid.parse(chart));
  });

  it('parses labels with quotes, slashes, and leading dashes', async () => {
    const model: FlowchartModel = {
      direction: 'LR',
      nodes: [
        {
          id: 'n1',
          label: 'C:\\temp\\file -- "quoted"',
          shape: 'rounded',
          description: 'A path with \\ and "quotes"',
        },
        { id: 'n2', label: 'End', shape: 'stadium' },
      ],
      edges: [
        {
          id: 'e0',
          from: 'n1',
          to: 'n2',
          label: 'Status: OK; retry',
          style: 'dotted',
        },
      ],
      hasAdvancedSyntax: false,
    };

    await assert.doesNotReject(
      mermaid.parse(applyFlowchartDescriptions(serializeFlowchartModel(model)))
    );
  });
});
