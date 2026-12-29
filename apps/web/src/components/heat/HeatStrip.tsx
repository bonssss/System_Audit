import React from 'react';
import { SEVERITIES, Severity } from '@ai-scanner/shared';
import { cn } from '@/lib/utils';

const COLOUR: Record<Severity, string> = {
  CRITICAL: 'bg-[#f0321a]',
  HIGH: 'bg-[#ff8a1a]',
  MEDIUM: 'bg-[#ffd447]',
  LOW: 'bg-[#a58fc0]',
  INFO: 'bg-[#a58fc0]/50',
};
const HEIGHT: Record<Severity, string> = { CRITICAL: 'h-full', HIGH: 'h-3/4', MEDIUM: 'h-1/2', LOW: 'h-1/3', INFO: 'h-1/4' };

/** One bar per open problem, hottest first. The words beside it say the same, so it is hidden from screen readers. */
export function HeatStrip({ counts, max = 60, className }: { counts: Partial<Record<Severity, number>>; max?: number; className?: string }) {
  const cells = SEVERITIES.flatMap((s) => Array<Severity>(Math.min(max, counts[s] ?? 0)).fill(s)).slice(0, max);
  return (
    <span aria-hidden className={cn('flex items-end gap-[3px] overflow-hidden', className)}>
      {cells.map((severity, i) => (
        <span
          key={i}
          className={cn('flex-1 max-w-2 rounded-[1px] origin-bottom animate-grow', COLOUR[severity], HEIGHT[severity])}
          style={{ animationDelay: `${Math.min(i * 14, 500)}ms` }}
        />
      ))}
    </span>
  );
}
