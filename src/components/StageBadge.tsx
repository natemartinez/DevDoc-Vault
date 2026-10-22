import React from 'react';
import type { LifecycleStage } from '@/types/vault';
import { LIFECYCLE_STAGE_CONFIG } from '@/types/vault';

interface StageBadgeProps {
  stage: LifecycleStage;
  className?: string;
  showIcon?: boolean;
}

const STAGE_STYLES: Record<LifecycleStage, { bg: string; text: string; border: string; dot: string }> = {
  architecture: {
    bg: 'bg-purple-50 dark:bg-purple-950/40',
    text: 'text-purple-700 dark:text-purple-300',
    border: 'border-purple-200 dark:border-purple-800/60',
    dot: 'bg-purple-500',
  },
  development: {
    bg: 'bg-blue-50 dark:bg-blue-950/40',
    text: 'text-blue-700 dark:text-blue-300',
    border: 'border-blue-200 dark:border-blue-800/60',
    dot: 'bg-blue-500',
  },
  testing: {
    bg: 'bg-emerald-50 dark:bg-emerald-950/40',
    text: 'text-emerald-700 dark:text-emerald-300',
    border: 'border-emerald-200 dark:border-emerald-800/60',
    dot: 'bg-emerald-500',
  },
  deployment: {
    bg: 'bg-amber-50 dark:bg-amber-950/40',
    text: 'text-amber-700 dark:text-amber-300',
    border: 'border-amber-200 dark:border-amber-800/60',
    dot: 'bg-amber-500',
  },
  operations: {
    bg: 'bg-rose-50 dark:bg-rose-950/40',
    text: 'text-rose-700 dark:text-rose-300',
    border: 'border-rose-200 dark:border-rose-800/60',
    dot: 'bg-rose-500',
  },
  backlog: {
    bg: 'bg-orange-50 dark:bg-orange-950/40',
    text: 'text-orange-700 dark:text-orange-300',
    border: 'border-orange-200 dark:border-orange-800/60',
    dot: 'bg-orange-500',
  },
  notes: {
    bg: 'bg-teal-50 dark:bg-teal-950/40',
    text: 'text-teal-700 dark:text-teal-300',
    border: 'border-teal-200 dark:border-teal-800/60',
    dot: 'bg-teal-500',
  },
};

export const StageBadge: React.FC<StageBadgeProps> = ({
  stage,
  className = '',
  showIcon = true,
}) => {
  const config = LIFECYCLE_STAGE_CONFIG[stage] || { label: stage };
  const styles = STAGE_STYLES[stage] || {
    bg: 'bg-zinc-100 dark:bg-zinc-800',
    text: 'text-zinc-700 dark:text-zinc-300',
    border: 'border-zinc-200 dark:border-zinc-700',
    dot: 'bg-zinc-400',
  };

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[0.6875rem] font-medium border ${styles.bg} ${styles.text} ${styles.border} ${className}`}
    >
      {showIcon && <span className={`w-1.5 h-1.5 rounded-full ${styles.dot}`} />}
      <span className="capitalize">{config.label}</span>
    </span>
  );
};
