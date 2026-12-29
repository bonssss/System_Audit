import React from 'react';
import { determineGrade } from '@ai-scanner/shared';
import { buildTrend, DashboardStats } from '@/lib/dashboard-stats';

/** The four numbers at the top. All but the change come from the newest scan of each project. */
export function Summary({ stats, projectCount }: { stats: DashboardStats; projectCount: number }) {
  const trend = buildTrend(stats.scans, '');
  const now = trend[trend.length - 1];
  const change = trend.length > 1 ? now.score - trend[trend.length - 2].score : 0;
  const open = stats.severities.reduce((n, s) => n + s.count, 0);
  const urgent = stats.severities.filter((s) => s.severity === 'CRITICAL' || s.severity === 'HIGH').reduce((n, s) => n + s.count, 0);

  const tiles = [
    {
      name: 'Average score',
      value: now.score,
      note: `Grade ${determineGrade(now.score)}${change ? `, ${change > 0 ? 'up' : 'down'} ${Math.abs(change)} with the last scan` : ', out of 100'}`,
    },
    { name: 'Critical and high risk', value: urgent, note: urgent ? 'Fix these first' : 'Nothing urgent' },
    { name: 'Open problems', value: open, note: `${stats.dealtWith.toLocaleString()} dealt with` },
    { name: 'Scans', value: stats.scans.length, note: `Of ${projectCount} project${projectCount === 1 ? '' : 's'}` },
  ];

  return (
    <dl className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
      {tiles.map(({ name, value, note }, i) => (
        <div key={name} className="p-4 sm:p-6 rounded-3xl bg-background dark:bg-surface text-foreground animate-rise" style={{ animationDelay: `${i * 80}ms` }}>
          <dt className="text-base font-semibold">{name}</dt>
          <dd>
            <span className="block mt-3 sm:mt-6 font-display text-6xl sm:text-7xl leading-none">{value.toLocaleString()}</span>
            <span className="block mt-2 text-sm sm:text-base text-muted-foreground">{note}</span>
          </dd>
        </div>
      ))}
    </dl>
  );
}
