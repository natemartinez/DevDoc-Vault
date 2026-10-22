import React from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  GitBranch,
  Link2,
  Plus,
  Trash2,
  Workflow,
} from 'lucide-react';
import {
  createFlowchartNodeId,
  FLOWCHART_DIRECTION_OPTIONS,
  FLOWCHART_SHAPE_OPTIONS,
  parseFlowchartModel,
  serializeFlowchartModel,
  type FlowchartEdgeStyle,
  type FlowchartModel,
  type FlowchartModelEdge,
  type FlowchartModelNode,
  type FlowchartNodeShape,
} from '../lib/flowchart';

interface MermaidVisualBuilderProps {
  chart: string;
  onChange: (chart: string) => void;
  onSwitchToCode?: () => void;
}

const EMPTY_MODEL: FlowchartModel = {
  direction: 'TD',
  nodes: [],
  edges: [],
  hasAdvancedSyntax: false,
};

const EDGE_STYLE_OPTIONS: Array<{ value: FlowchartEdgeStyle; label: string }> = [
  { value: 'arrow', label: 'Arrow' },
  { value: 'line', label: 'Line' },
  { value: 'dotted', label: 'Dotted' },
  { value: 'thick', label: 'Thick' },
];

const inputClass =
  'w-full text-xs px-2.5 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-800 dark:text-zinc-200 placeholder:text-zinc-400 focus:outline-none focus:ring-1 focus:ring-purple-500';

const selectClass =
  'text-xs px-2 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-200 focus:outline-none focus:ring-1 focus:ring-purple-500';

export const MermaidVisualBuilder: React.FC<MermaidVisualBuilderProps> = ({
  chart,
  onChange,
  onSwitchToCode,
}) => {
  const model = parseFlowchartModel(chart) || (chart.trim() ? null : EMPTY_MODEL);

  if (!model) {
    return (
      <div className="flex-1 flex items-center justify-center p-6">
        <div className="max-w-sm text-center space-y-3">
          <div className="w-11 h-11 rounded-2xl bg-purple-50 dark:bg-purple-950/40 text-purple-600 dark:text-purple-400 flex items-center justify-center mx-auto">
            <Workflow className="w-5 h-5" />
          </div>
          <h3 className="text-sm font-bold text-zinc-900 dark:text-white">
            Visual builder is for flowcharts
          </h3>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed">
            This diagram uses a different Mermaid type (sequence, state, ER, or
            class). Use Advanced Code to edit it.
          </p>
          {onSwitchToCode && (
            <button
              type="button"
              onClick={onSwitchToCode}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-xs font-semibold transition hover:opacity-90"
            >
              Switch to Advanced Code
            </button>
          )}
        </div>
      </div>
    );
  }

  if (model.hasAdvancedSyntax) {
    return (
      <div className="flex-1 flex items-center justify-center p-6">
        <div className="max-w-sm text-center space-y-3">
          <div className="w-11 h-11 rounded-2xl bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 flex items-center justify-center mx-auto">
            <AlertTriangle className="w-5 h-5" />
          </div>
          <h3 className="text-sm font-bold text-zinc-900 dark:text-white">
            This flowchart uses advanced features
          </h3>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed">
            Subgraphs, custom styling, and link actions can’t be rebuilt
            visually without changing the diagram. Use Advanced Code for this
            one.
          </p>
          {onSwitchToCode && (
            <button
              type="button"
              onClick={onSwitchToCode}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-xs font-semibold transition hover:opacity-90"
            >
              Switch to Advanced Code
            </button>
          )}
        </div>
      </div>
    );
  }

  const commit = (next: FlowchartModel) => {
    onChange(serializeFlowchartModel(next));
  };

  const updateNode = (
    id: string,
    patch: Partial<FlowchartModelNode>
  ) => {
    commit({
      ...model,
      nodes: model.nodes.map((node) =>
        node.id === id ? { ...node, ...patch } : node
      ),
    });
  };

  const addNode = () => {
    const node: FlowchartModelNode = {
      id: createFlowchartNodeId(model.nodes),
      label: 'New step',
      shape: 'rect',
      description: '',
    };
    commit({ ...model, nodes: [...model.nodes, node] });
  };

  const deleteNode = (id: string) => {
    commit({
      ...model,
      nodes: model.nodes.filter((node) => node.id !== id),
      edges: model.edges.filter((edge) => edge.from !== id && edge.to !== id),
    });
  };

  const moveNode = (id: string, direction: 'up' | 'down') => {
    const index = model.nodes.findIndex((node) => node.id === id);
    const target = direction === 'up' ? index - 1 : index + 1;
    if (index < 0 || target < 0 || target >= model.nodes.length) return;
    const nodes = [...model.nodes];
    [nodes[index], nodes[target]] = [nodes[target], nodes[index]];
    commit({ ...model, nodes });
  };

  const updateEdge = (
    id: string,
    patch: Partial<FlowchartModelEdge>
  ) => {
    commit({
      ...model,
      edges: model.edges.map((edge) =>
        edge.id === id ? { ...edge, ...patch } : edge
      ),
    });
  };

  const addEdge = () => {
    if (model.nodes.length < 2) return;
    commit({
      ...model,
      edges: [
        ...model.edges,
        {
          id: `e${Date.now()}`,
          from: model.nodes[model.nodes.length - 2].id,
          to: model.nodes[model.nodes.length - 1].id,
          label: '',
          style: 'arrow',
        },
      ],
    });
  };

  const deleteEdge = (id: string) => {
    commit({ ...model, edges: model.edges.filter((edge) => edge.id !== id) });
  };

  const nodeLabel = (node: FlowchartModelNode) =>
    `${node.label.trim() || '(untitled)'} (${node.id})`;

  return (
    <div className="flex-1 overflow-y-auto p-3 sm:p-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="text-[0.6875rem] font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
            Direction
          </span>
          <select
            value={model.direction}
            onChange={(event) =>
              commit({
                ...model,
                direction: event.target.value as FlowchartModel['direction'],
              })
            }
            className={selectClass}
          >
            {FLOWCHART_DIRECTION_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={addNode}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-purple-600 hover:bg-purple-700 text-white text-xs font-semibold shadow-xs transition"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Flow point</span>
          </button>
          <button
            type="button"
            onClick={addEdge}
            disabled={model.nodes.length < 2}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-200 text-xs font-semibold hover:bg-zinc-50 dark:hover:bg-zinc-800 disabled:opacity-40 disabled:pointer-events-none transition"
            title={
              model.nodes.length < 2
                ? 'Add at least two flow points first'
                : 'Connect two flow points'
            }
          >
            <Link2 className="w-3.5 h-3.5" />
            <span>Connection</span>
          </button>
        </div>
      </div>

      <section className="space-y-2">
        <div className="flex items-center justify-between">
          <h3 className="flex items-center gap-1.5 text-xs font-bold text-zinc-800 dark:text-zinc-100">
            <GitBranch className="w-3.5 h-3.5 text-purple-500" />
            <span>Flow points</span>
            <span className="text-[0.625rem] font-mono text-zinc-400">
              {model.nodes.length}
            </span>
          </h3>
        </div>

        {model.nodes.length === 0 ? (
          <div className="rounded-xl border border-dashed border-zinc-200 dark:border-zinc-800 p-5 text-center space-y-2">
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Start by adding the first step in your process.
            </p>
            <button
              type="button"
              onClick={addNode}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-purple-600 hover:bg-purple-700 text-white text-xs font-semibold transition"
            >
              <Plus className="w-3.5 h-3.5" />
              Add flow point
            </button>
          </div>
        ) : (
          <div className="space-y-2">
            {model.nodes.map((node, index) => (
              <div
                key={node.id}
                className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/60 p-2.5 space-y-1.5"
              >
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="font-mono text-[0.625rem] px-1.5 py-0.5 rounded bg-zinc-100 dark:bg-zinc-800 text-zinc-500 dark:text-zinc-400 border border-zinc-200 dark:border-zinc-700">
                    {node.id}
                  </span>
                  <input
                    type="text"
                    value={node.label}
                    onChange={(event) =>
                      updateNode(node.id, { label: event.target.value })
                    }
                    onBlur={(event) =>
                      updateNode(node.id, { label: event.target.value.trim() })
                    }
                    placeholder="Flow point label"
                    className={`${inputClass} flex-1 min-w-[130px]`}
                  />
                  <select
                    value={node.shape}
                    onChange={(event) =>
                      updateNode(node.id, {
                        shape: event.target.value as FlowchartNodeShape,
                      })
                    }
                    className={selectClass}
                    title="Node shape"
                  >
                    {FLOWCHART_SHAPE_OPTIONS.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>
                  <div className="flex items-center gap-0.5">
                    <button
                      type="button"
                      onClick={() => moveNode(node.id, 'up')}
                      disabled={index === 0}
                      className="p-1 rounded text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 disabled:opacity-25 disabled:pointer-events-none transition"
                      title="Move flow point up"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => moveNode(node.id, 'down')}
                      disabled={index === model.nodes.length - 1}
                      className="p-1 rounded text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 disabled:opacity-25 disabled:pointer-events-none transition"
                      title="Move flow point down"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => deleteNode(node.id)}
                      className="p-1 rounded text-zinc-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition"
                      title="Delete flow point"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <input
                  type="text"
                  value={node.description || ''}
                  onChange={(event) =>
                    updateNode(node.id, { description: event.target.value })
                  }
                  onBlur={(event) =>
                    updateNode(node.id, {
                      description: event.target.value.trim(),
                    })
                  }
                  placeholder="Describe this flow point (optional)"
                  className={inputClass}
                />
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="space-y-2">
        <div className="flex items-center justify-between">
          <h3 className="flex items-center gap-1.5 text-xs font-bold text-zinc-800 dark:text-zinc-100">
            <Link2 className="w-3.5 h-3.5 text-purple-500" />
            <span>Connections</span>
            <span className="text-[0.625rem] font-mono text-zinc-400">
              {model.edges.length}
            </span>
          </h3>
        </div>

        {model.nodes.length < 2 ? (
          <p className="text-[0.6875rem] text-zinc-400 dark:text-zinc-500">
            Add at least two flow points to connect them.
          </p>
        ) : model.edges.length === 0 ? (
          <div className="rounded-xl border border-dashed border-zinc-200 dark:border-zinc-800 p-4 text-center space-y-2">
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Connect flow points to show the order of your process.
            </p>
            <button
              type="button"
              onClick={addEdge}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-200 text-xs font-semibold hover:bg-zinc-50 dark:hover:bg-zinc-800 transition"
            >
              <Link2 className="w-3.5 h-3.5" />
              Add connection
            </button>
          </div>
        ) : (
          <div className="space-y-2">
            {model.edges.map((edge) => (
              <div
                key={edge.id}
                className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/60 p-2.5 space-y-1.5"
              >
                <div className="flex flex-wrap items-center gap-1.5">
                  <select
                    value={edge.from}
                    onChange={(event) =>
                      updateEdge(edge.id, { from: event.target.value })
                    }
                    className={`${selectClass} flex-1 min-w-[100px]`}
                    title="From flow point"
                  >
                    {model.nodes.map((node) => (
                      <option key={node.id} value={node.id}>
                        {nodeLabel(node)}
                      </option>
                    ))}
                  </select>

                  <select
                    value={edge.style}
                    onChange={(event) =>
                      updateEdge(edge.id, {
                        style: event.target.value as FlowchartEdgeStyle,
                      })
                    }
                    className={selectClass}
                    title="Connection style"
                  >
                    {EDGE_STYLE_OPTIONS.map((option) => (
                      <option key={option.value} value={option.value}>
                        {option.label}
                      </option>
                    ))}
                  </select>

                  <select
                    value={edge.to}
                    onChange={(event) =>
                      updateEdge(edge.id, { to: event.target.value })
                    }
                    className={`${selectClass} flex-1 min-w-[100px]`}
                    title="To flow point"
                  >
                    {model.nodes.map((node) => (
                      <option key={node.id} value={node.id}>
                        {nodeLabel(node)}
                      </option>
                    ))}
                  </select>

                  <button
                    type="button"
                    onClick={() => deleteEdge(edge.id)}
                    className="p-1 rounded text-zinc-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition"
                    title="Delete connection"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>

                <input
                  type="text"
                  value={edge.label}
                  onChange={(event) =>
                    updateEdge(edge.id, { label: event.target.value })
                  }
                  onBlur={(event) =>
                    updateEdge(edge.id, { label: event.target.value.trim() })
                  }
                  placeholder="Connection label, e.g. Yes or No (optional)"
                  className={inputClass}
                />
              </div>
            ))}
          </div>
        )}
      </section>

      <p className="text-[0.625rem] text-zinc-400 dark:text-zinc-500">
        Changes update the live preview instantly. Switch to Advanced Code only
        if you need Mermaid-specific syntax.
      </p>
    </div>
  );
};
