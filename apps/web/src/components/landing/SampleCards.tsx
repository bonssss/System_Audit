import React from 'react';
import { cn } from '@/lib/utils';

// All of these show the example report further down the page. 69 is what the scanner gives those five problems.
const SCORE = 69;
const TICKS = 15;
const LEVELS = [
  { name: 'Critical', count: 2, colour: 'bg-[#e5342b]' },
  { name: 'High', count: 2, colour: 'bg-[#ff9330]' },
  { name: 'Medium', count: 1, colour: 'bg-[#f5c518]' },
];

export const glass = 'rounded-[1.75rem] bg-white/90 dark:bg-surface text-foreground shadow-[0_24px_60px_-20px_rgb(10_40_90/0.45)] p-6';

export function ScoreCard({ className }: { className?: string }) {
  return (
    <div className={cn(glass, className)}>
      <p className="flex items-center justify-between text-lg font-semibold">
        Score <span className="px-3 py-1 rounded-full bg-secondary text-sm font-medium">Example</span>
      </p>
      <div className="relative mt-3">
        <svg aria-hidden viewBox="0 0 240 128" className="w-full">
          {Array.from({ length: TICKS }, (_, i) => (
            <rect
              key={i}
              x="4"
              y="113"
              width="40"
              height="14"
              rx="7"
              transform={`rotate(${(i * 180) / (TICKS - 1)} 120 120)`}
              className={cn('animate-tick', i < Math.round((SCORE / 100) * TICKS) ? 'fill-brand' : 'fill-[#d5e2fb] dark:fill-secondary')}
              style={{ animationDelay: `${700 + i * 60}ms` }}
            />
          ))}
        </svg>
        <p className="absolute inset-x-0 bottom-0 text-center">
          <span className="block font-display text-6xl leading-none">{SCORE}</span>
          <span className="block mt-1 text-sm text-muted-foreground dark:text-foreground">Grade C</span>
        </p>
      </div>
    </div>
  );
}

export function ProblemsCard({ className }: { className?: string }) {
  return (
    <div className={cn(glass, className)}>
      <p className="text-lg font-semibold">Open problems</p>
      <p className="font-display text-5xl leading-tight">5</p>
      <div className="mt-3 grid grid-cols-3 gap-3 text-sm text-muted-foreground">
        {LEVELS.map(({ name, count, colour }, i) => (
          <div key={name}>
            <span aria-hidden className="flex items-end h-24 rounded-2xl bg-[#e8effb] dark:bg-secondary overflow-hidden">
              <span className={cn('w-full rounded-2xl origin-bottom animate-grow', colour)} style={{ height: `${count * 45}%`, animationDelay: `${900 + i * 120}ms` }} />
            </span>
            <span className="block mt-1.5">
              {count} {name.toLowerCase()}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function FixCard({ className }: { className?: string }) {
  return (
    <div className={cn(glass, className)}>
      <p className="text-lg font-semibold">Fix this first</p>
      <p className="mt-2 font-display text-3xl leading-[1.05]">Open to SQL injection</p>
      <p className="mt-1.5 font-mono text-sm text-muted-foreground">src/orders.ts:42</p>
      <p className="mt-4 p-3.5 rounded-2xl bg-[#e4f6ec] text-sm text-[#12482c] dark:bg-emerald-950 dark:text-emerald-100">Pass the values as parameters, so the database never treats them as part of the query.</p>
    </div>
  );
}
