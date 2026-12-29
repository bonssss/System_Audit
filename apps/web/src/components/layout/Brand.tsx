import React from 'react';
import { ShieldAlert } from 'lucide-react';

export function Brand() {
  return (
    <span className="flex items-center gap-2.5 text-base font-bold tracking-tight whitespace-nowrap">
      <span className="w-8 h-8 flex-none rounded-lg bg-primary text-primary-foreground flex items-center justify-center">
        <ShieldAlert aria-hidden className="w-4 h-4" />
      </span>
      System Audit
    </span>
  );
}
