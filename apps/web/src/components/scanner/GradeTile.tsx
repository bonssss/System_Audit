import React from 'react';
import { cn, getGradeBadge } from '@/lib/utils';

export function GradeTile({ grade }: { grade: string | null }) {
  return (
    <span
      className={cn('w-14 h-14 flex-none flex items-center justify-center rounded-full border font-display text-3xl', getGradeBadge(grade))}
    >
      <span className="sr-only">{grade ? 'Grade ' : 'No grade yet'}</span>
      {grade ?? <span aria-hidden>–</span>}
    </span>
  );
}
