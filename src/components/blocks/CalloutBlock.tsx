import React from 'react';
import { Info, AlertTriangle, Lightbulb } from 'lucide-react';
import { MarkdownText } from '../MarkdownText';

interface CalloutBlockProps {
  content: string;
  tone?: 'info' | 'warning' | 'tip';
  isRenderMode?: boolean;
  onChange: (newContent: string, newMeta?: Record<string, any>) => void;
}

const TONES = [
  {
    id: 'info' as const,
    label: 'Insight / Decision',
    icon: Info,
    badgeColor: 'border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 bg-blue-50 dark:bg-blue-950/40',
    containerColor: 'bg-blue-50/50 dark:bg-blue-950/20 border-l-4 border-blue-500',
    iconColor: 'text-blue-500',
  },
  {
    id: 'warning' as const,
    label: 'Failure Mode / Debt',
    icon: AlertTriangle,
    badgeColor: 'border-amber-200 dark:border-amber-800 text-amber-700 dark:text-amber-300 bg-amber-50 dark:bg-amber-950/40',
    containerColor: 'bg-amber-50/50 dark:bg-amber-950/20 border-l-4 border-amber-500',
    iconColor: 'text-amber-500',
  },
  {
    id: 'tip' as const,
    label: 'Engineering Tip',
    icon: Lightbulb,
    badgeColor: 'border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40',
    containerColor: 'bg-emerald-50/50 dark:bg-emerald-950/20 border-l-4 border-emerald-500',
    iconColor: 'text-emerald-500',
  },
];

export const CalloutBlock: React.FC<CalloutBlockProps> = ({
  content,
  tone = 'info',
  isRenderMode = false,
  onChange,
}) => {
  const currentTone = TONES.find((t) => t.id === tone) || TONES[0];
  const IconComponent = currentTone.icon;

  const handleToneChange = (newTone: 'info' | 'warning' | 'tip') => {
    onChange(content, { tone: newTone });
  };

  // In publication rendering mode: clean left-accent banner
  if (isRenderMode) {
    return (
      <div className={`rounded-r-xl p-3.5 my-2 space-y-1.5 ${currentTone.containerColor}`}>
        <div className="flex items-center gap-1.5">
          <IconComponent className={`w-3.5 h-3.5 ${currentTone.iconColor}`} />
          <span className="text-[0.625rem] font-bold uppercase tracking-wider text-zinc-700 dark:text-zinc-300">
            {currentTone.label}
          </span>
        </div>
        <div className="pl-5 font-sans">
          <MarkdownText content={content} />
        </div>
      </div>
    );
  }

  return (
    <div className={`rounded-r-xl p-3 space-y-2 ${currentTone.containerColor}`}>
      {/* Tone Switcher */}
      <div className="flex items-center justify-between pb-1.5 border-b border-black/5 dark:border-white/5 opacity-80 hover:opacity-100 transition-opacity">
        <div className="flex items-center gap-1.5">
          <IconComponent className={`w-3.5 h-3.5 ${currentTone.iconColor}`} />
          <span className="text-[0.625rem] font-bold uppercase tracking-wider text-zinc-700 dark:text-zinc-300">
            {currentTone.label}
          </span>
        </div>

        <div className="flex items-center gap-1">
          {TONES.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => handleToneChange(t.id)}
              className={`text-[0.5625rem] px-1.5 py-0.5 rounded font-medium border transition ${
                tone === t.id
                  ? t.badgeColor
                  : 'border-transparent text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200'
              }`}
            >
              {t.id.toUpperCase()}
            </button>
          ))}
        </div>
      </div>

      {/* Editable Content */}
      <textarea
        value={content}
        onChange={(e) => onChange(e.target.value, { tone })}
        rows={2}
        className="w-full text-xs text-zinc-800 dark:text-zinc-200 bg-transparent border-0 focus:ring-0 focus:outline-none resize-y placeholder:text-zinc-400 pl-5 leading-relaxed"
        placeholder="State the core technical decision, failure safeguard, or why alternative approaches were rejected..."
      />
    </div>
  );
};
