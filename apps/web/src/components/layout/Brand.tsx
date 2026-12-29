import React from 'react';
import { cn } from '@/lib/utils';

export function Brand({ nameClassName }: { nameClassName?: string }) {
  return (
    <span className="flex items-center gap-2.5 font-display text-2xl leading-none whitespace-nowrap">
      <svg aria-hidden viewBox="0 0 32 32" className="w-9 h-9 flex-none">
        <circle cx="16" cy="16" r="16" fill="#0050f0" />
        <path fill="#fff" d="M1.6 23.4a6.2 6.2 0 0 1 7.3-5.6 7.4 7.4 0 0 1 13.9-1.4 6.3 6.3 0 0 1 8.4 4.6A16 16 0 0 1 1.6 23.4Z" />
      </svg>
      <span className={cn(nameClassName)}>System Audit</span>
    </span>
  );
}
