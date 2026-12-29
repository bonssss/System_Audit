import React from 'react';
import Link from 'next/link';
import { Severity } from '@ai-scanner/shared';
import { DashboardStats } from '@/lib/dashboard-stats';
import { panel } from '@/lib/ui';
import { cn } from '@/lib/utils';
import { Key } from './TrendCharts';

const RISK: Record<Severity, { name: string; bar: string }> = {
  CRITICAL: { name: 'Critical', bar: 'bg-[#e5342b]' },
  HIGH: { name: 'High', bar: 'bg-[#ff9330]' },
  MEDIUM: { name: 'Medium', bar: 'bg-[#f5c518]' },
  LOW: { name: 'Low', bar: 'bg-[#5b93ee]' },
  INFO: { name: 'Info', bar: 'bg-[#8a96a8]' },
};

interface Row {
  name: string;
  /** What to print at the end, when that isn't the total */
  value?: string;
  parts: { size: number; bar: string }[];
}

/** Labelled horizontal bars. Every value is printed, so nothing depends on colour or on hovering. */
function Bars({ rows, max }: { rows: Row[]; max?: number }) {
  const total = (row: Row) => row.parts.reduce((n, p) => n + p.size, 0);
  const longest = max ?? Math.max(1, ...rows.map(total));
  return (
    <dl className="space-y-4">
      {rows.map((row) => (
        <div key={row.name}>
          <div className="mb-1.5 flex justify-between gap-4 text-base">
            <dt className="text-foreground">{row.name}</dt>
            <dd className="flex-none font-semibold text-foreground tabular-nums">{row.value ?? total(row)}</dd>
          </div>
          <div aria-hidden className="h-2.5 flex gap-0.5 rounded-r bg-secondary">
            {row.parts.map(
              (part) =>
                part.size > 0 && (
                  <span
                    key={part.bar}
                    className={cn('h-full min-w-1 last:rounded-r origin-left animate-widen', part.bar)}
                    style={{ width: `${(part.size / longest) * 100}%` }}
                  />
                )
            )}
          </div>
        </div>
      ))}
    </dl>
  );
}

function Card({ title, note, className, children }: { title: string; note?: React.ReactNode; className?: string; children: React.ReactNode }) {
  return (
    <section className={cn(panel, 'min-w-0 p-5 sm:p-7', className)}>
      <h3 className="text-lg font-semibold text-foreground">{title}</h3>
      {note && <p className="flex flex-wrap gap-x-5 text-base text-muted-foreground">{note}</p>}
      <div className="mt-6">{children}</div>
    </section>
  );
}

export function Breakdown({ stats }: { stats: DashboardStats }) {
  const hasOpen = stats.areas.length > 0;
  const lines = stats.languages.reduce((n, l) => n + l.lines, 0);
  const [main, rest] = [stats.languages.slice(0, 5), stats.languages.slice(5)];
  const languages = rest.length ? [...main, { name: 'Other', lines: rest.reduce((n, l) => n + l.lines, 0) }] : main;
  const share = (n: number) => (n / lines < 0.01 ? 'under 1%' : `${Math.round((n / lines) * 100)}%`);

  return (
    <section aria-labelledby="breakdown" className="space-y-4">
      <div>
        <h2 id="breakdown" className="font-display text-4xl leading-none text-foreground">
          Where you stand
        </h2>
        <p className="mt-2 text-base text-muted-foreground">From the newest scan of each project.</p>
      </div>
      <div className="grid md:grid-cols-2 lg:grid-cols-6 gap-4">
        {hasOpen && (
          <>
            <Card title="Open problems by risk" className="lg:col-span-2">
              <Bars rows={stats.severities.map(({ severity, count }) => ({ name: RISK[severity].name, parts: [{ size: count, bar: RISK[severity].bar }] }))} />
            </Card>
            <Card
              title="Open problems by area"
              className="lg:col-span-2"
              note={
                <>
                  <Key className="bg-chart-urgent">Critical and high</Key>
                  <Key className="bg-chart-other">Lower risk</Key>
                </>
              }
            >
              <Bars
                rows={stats.areas.map(({ name, urgent, other }) => ({
                  name,
                  parts: [
                    { size: urgent, bar: 'bg-chart-urgent' },
                    { size: other, bar: 'bg-chart-other' },
                  ],
                }))}
              />
            </Card>
          </>
        )}
        <Card title="Average score by area" note="Out of 100, weakest first" className={hasOpen ? 'lg:col-span-2' : 'lg:col-span-3'}>
          <Bars max={100} rows={stats.scores.map(({ name, value }) => ({ name, parts: [{ size: value, bar: 'bg-brand' }] }))} />
        </Card>
        {hasOpen && (
          <Card title="Most common problems" className="lg:col-span-4">
            <ol className="-my-3 divide-y divide-border">
              {stats.checks.map(({ id, title, severity, count }) => (
                <li key={id} className="py-3 flex items-center gap-4 text-base">
                  <span className="w-12 flex-none font-display text-3xl leading-none text-foreground tabular-nums">{count}</span>
                  <span className="flex-1 min-w-0 text-foreground break-words">{title}</span>
                  <span className="flex-none text-sm text-muted-foreground">
                    <Key className={RISK[severity].bar}>{RISK[severity].name}</Key>
                  </span>
                </li>
              ))}
            </ol>
            <Link href="/rules" className="mt-6 min-h-11 inline-flex items-center text-base font-semibold text-foreground underline underline-offset-4">
              How to fix these
            </Link>
          </Card>
        )}
        {languages.length > 0 && (
          <Card title="Languages" note={`${lines.toLocaleString()} lines of code`} className={hasOpen ? 'lg:col-span-2' : 'lg:col-span-3'}>
            <Bars max={lines} rows={languages.map((l) => ({ name: l.name, value: share(l.lines), parts: [{ size: l.lines, bar: 'bg-brand' }] }))} />
          </Card>
        )}
      </div>
    </section>
  );
}
