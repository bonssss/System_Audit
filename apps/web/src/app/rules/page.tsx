'use client';

import React, { useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { listChecks } from '@/lib/finding-text';
import { field, page, pageTitle, panel } from '@/lib/ui';
import { cn } from '@/lib/utils';

const AREAS = listChecks();
const TOTAL = AREAS.reduce((n, area) => n + area.checks.length, 0);

export default function ChecksPage() {
  const [query, setQuery] = useState('');
  const search = query.trim().toLowerCase();
  const shown = AREAS.map((area) => ({
    ...area,
    checks: area.checks.filter((c) => `${c.title} ${c.why} ${c.fix} ${c.id}`.toLowerCase().includes(search)),
  })).filter((area) => area.checks.length > 0);

  return (
    <div className={cn(page, 'space-y-8')}>
      <div>
        <h1 className={pageTitle}>What the scanner looks for</h1>
        <p className="mt-3 max-w-prose text-lg text-muted-foreground">
          {TOTAL} kinds of problem. It matches known patterns, so it can miss some and sometimes flags code that is fine.
        </p>
      </div>
      <input
        type="search"
        aria-label="Search checks"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Search checks"
        className={cn(field, 'sm:max-w-xs')}
      />
      {shown.length === 0 && <p className="text-base text-muted-foreground">No checks match.</p>}
      {shown.map((area) => (
        <section key={area.title} className="space-y-3">
          <h2 className="font-display text-3xl leading-tight text-foreground">{area.title}</h2>
          <div className={cn(panel, 'overflow-hidden divide-y divide-border')}>
            {area.checks.map((c) => (
              <details key={c.id} className="group">
                <summary className="min-h-14 px-4 sm:px-5 py-3 flex items-center justify-between gap-4 text-base font-semibold text-foreground cursor-pointer list-none hover:bg-surface-hover transition-colors [&::-webkit-details-marker]:hidden">
                  {c.title}
                  <ChevronDown aria-hidden className="w-5 h-5 flex-none transition-transform group-open:rotate-180" />
                </summary>
                <div className="px-4 sm:px-5 pt-1 pb-5 grid md:grid-cols-2 gap-5 md:gap-10 text-base text-muted-foreground">
                  <div>
                    <h3 className="mb-1 text-sm font-bold text-foreground">Why it matters</h3>
                    <p>{c.why}</p>
                  </div>
                  <div>
                    <h3 className="mb-1 text-sm font-bold text-foreground">How to fix it</h3>
                    <p>{c.fix}</p>
                  </div>
                </div>
              </details>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
