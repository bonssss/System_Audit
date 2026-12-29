import React from 'react';
import { cn, getGradeBadge } from '@/lib/utils';

export function GradeTile({ grade }: { grade: string | null }) {
  return (
    <span
      className={cn('w-12 h-12 flex-none flex items-center justify-center rounded-xl border font-display text-xl', getGradeBadge(grade))}
    >
      <span className="sr-only">{grade ? 'Grade ' : 'No grade yet'}</span>
      {grade ?? <span aria-hidden>–</span>}
    </span>
  );
}
