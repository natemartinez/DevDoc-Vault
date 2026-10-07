import React from 'react';
import { Plus, Trash2, CheckCircle2, Circle, Sparkles } from 'lucide-react';

interface ChecklistBlockProps {
  content: string;
  isRenderMode?: boolean;
  onChange: (newContent: string) => void;
}

interface Item {
  id: string;
  completed: boolean;
  text: string;
}

const PRESETS = [
  {
    id: 'engineering-verification',
    label: 'Engineering Verification',
    content: `- [x] Architecture topology validated
- [x] Database transactions configured with WAL mode
- [ ] Automated end-to-end regression tests written
- [ ] Production rollback triggers documented`,
  },
  {
    id: 'security-compliance',
    label: 'Security & Auth',
    content: `- [x] All database queries use parameterized prepared statements
- [x] Secrets masked and excluded from version control
- [ ] Argon2 password hashing configured
- [ ] Rate limiting enabled on auth endpoints`,
  },
  {
    id: 'release-signoff',
    label: 'Release Sign-Off',
    content: `- [x] Unit test coverage verified
- [ ] Staging canary deployment verified
- [ ] Monitoring dashboards & alerting active
- [ ] Release notes published`,
  },
];

function parseChecklist(raw: string): Item[] {
  const lines = raw.split('\n').filter((l) => l.trim());
  return lines.map((line, idx) => {
    const match = line.match(/^[-*+]\s+\[([ xX])\]\s*(.*)$/);
    if (match) {
      return {
        id: `item_${idx}`,
        completed: match[1].toLowerCase() === 'x',
        text: match[2],
      };
    }
    return {
      id: `item_${idx}`,
      completed: false,
      text: line.replace(/^[-*+]\s*/, ''),
    };
  });
}

function serializeChecklist(items: Item[]): string {
  return items
    .map((item) => `- [${item.completed ? 'x' : ' '}] ${item.text.trim()}`)
    .join('\n');
}

export const ChecklistBlock: React.FC<ChecklistBlockProps> = ({
  content,
  isRenderMode = false,
  onChange,
}) => {
  const items = parseChecklist(content);

  const handleToggle = (index: number) => {
    const updated = items.map((item, i) =>
      i === index ? { ...item, completed: !item.completed } : item
    );
    onChange(serializeChecklist(updated));
  };

  const handleTextChange = (index: number, newText: string) => {
    const updated = items.map((item, i) =>
      i === index ? { ...item, text: newText } : item
    );
    onChange(serializeChecklist(updated));
  };

  const handleAddItem = () => {
    const updated = [
      ...items,
      { id: `item_${Date.now()}`, completed: false, text: 'New task item' },
    ];
    onChange(serializeChecklist(updated));
  };

  const handleDeleteItem = (index: number) => {
    const updated = items.filter((_, i) => i !== index);
    onChange(serializeChecklist(updated));
  };

  const completedCount = items.filter((i) => i.completed).length;
  const progressPercent =
    items.length > 0 ? Math.round((completedCount / items.length) * 100) : 0;

  // In publication rendering mode: clean interactive checklist without editing controls
  if (isRenderMode) {
    return (
      <div className="space-y-1.5 my-1">
        {items.map((item, index) => (
          <div
            key={item.id}
            onClick={() => handleToggle(index)}
            className="flex items-center gap-2.5 py-1 px-1.5 rounded-lg hover:bg-zinc-50 dark:hover:bg-zinc-900/40 cursor-pointer select-none transition"
          >
            <span className="flex-shrink-0 text-zinc-400 hover:text-amber-500 transition">
              {item.completed ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-500 fill-emerald-500/10" />
              ) : (
                <Circle className="w-4 h-4" />
              )}
            </span>
            <span
              className={`text-xs ${
                item.completed
                  ? 'line-through text-zinc-400 dark:text-zinc-500'
                  : 'text-zinc-800 dark:text-zinc-200'
              }`}
            >
              {item.text}
            </span>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-2.5">
      {/* Presets and Progress */}
      <div className="flex flex-wrap items-center justify-between gap-1.5 pb-1 opacity-80 hover:opacity-100 transition-opacity">
        <div className="flex items-center gap-1 flex-wrap">
          <span className="text-[10px] font-medium text-zinc-400 flex items-center gap-1">
            <Sparkles className="w-2.5 h-2.5 text-amber-500" /> Presets:
          </span>
          {PRESETS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => onChange(p.content)}
              className="text-[10px] px-1.5 py-0.5 rounded border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 hover:text-amber-600 font-medium transition"
            >
              {p.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-2 text-xs">
          <span className="font-mono text-[10px] text-zinc-400">
            {completedCount}/{items.length} ({progressPercent}%)
          </span>
          <div className="w-14 h-1.5 bg-zinc-200 dark:bg-zinc-800 rounded-full overflow-hidden">
            <div
              className="h-full bg-amber-500 rounded-full transition-all duration-300"
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </div>
      </div>

      {/* Checklist items list */}
      <div className="space-y-1">
        {items.map((item, index) => (
          <div
            key={item.id}
            className="flex items-center gap-2 p-1 rounded-lg hover:bg-zinc-100/50 dark:hover:bg-zinc-800/40 group transition"
          >
            <button
              type="button"
              onClick={() => handleToggle(index)}
              className="flex-shrink-0 text-zinc-400 hover:text-amber-500 dark:hover:text-amber-400 transition"
              title={item.completed ? 'Mark uncompleted' : 'Mark completed'}
            >
              {item.completed ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-500 fill-emerald-500/10" />
              ) : (
                <Circle className="w-4 h-4" />
              )}
            </button>

            <input
              type="text"
              value={item.text}
              onChange={(e) => handleTextChange(index, e.target.value)}
              className={`flex-1 text-xs bg-transparent border-0 focus:ring-0 focus:outline-none py-0.5 ${
                item.completed
                  ? 'line-through text-zinc-400 dark:text-zinc-500'
                  : 'text-zinc-800 dark:text-zinc-200'
              }`}
              placeholder="Task description..."
            />

            <button
              type="button"
              onClick={() => handleDeleteItem(index)}
              className="opacity-0 group-hover:opacity-100 p-0.5 rounded text-zinc-400 hover:text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition"
              title="Delete task"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        ))}
      </div>

      {/* Add Task Button */}
      <button
        type="button"
        onClick={handleAddItem}
        className="flex items-center gap-1 text-[11px] font-medium text-amber-600 dark:text-amber-400 hover:text-amber-700 pt-0.5"
      >
        <Plus className="w-3 h-3" />
        <span>Add Task</span>
      </button>
    </div>
  );
};
