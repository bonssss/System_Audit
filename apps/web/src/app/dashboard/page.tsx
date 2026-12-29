'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ChevronRight, Plus } from 'lucide-react';
import { Breakdown } from '@/components/dashboard/Breakdown';
import { Summary } from '@/components/dashboard/Summary';
import { TrendCharts } from '@/components/dashboard/TrendCharts';
import { ErrorNote, Loading } from '@/components/layout/Status';
import { RiskBars } from '@/components/scanner/RiskBars';
import { GradeTile } from '@/components/scanner/GradeTile';
import { NewScanDialog } from '@/components/scanner/NewScanDialog';
import { api } from '@/lib/api';
import { DashboardStats } from '@/lib/dashboard-stats';
import { field, page, pageTitle, panel, primaryButton, secondaryButton } from '@/lib/ui';
import { cn } from '@/lib/utils';

interface Project {
  id: string;
  name: string;
  latestGrade: string | null;
  latestScore: number | null;
  previousScore: number | null;
  latestScanId: string | null;
  latestScanStatus: string | null;
  lastScanDate: string | null;
  criticalIssuesCount: number;
  highIssuesCount: number;
  openIssuesCount: number;
}

const count = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

function headline(projects: Project[]): string {
  const urgent = projects.filter((p) => p.criticalIssuesCount > 0).length;
  if (projects.length === 0) return 'Scan your first project';
  if (urgent) return `${count(urgent, 'project')} need${urgent === 1 ? 's' : ''} attention`;
  return 'No critical problems';
}

function summary(p: Project): { text: string; className: string } {
  if (!p.latestScanId) return { text: 'Not scanned yet', className: 'text-muted-foreground' };
  if (p.latestScanStatus === 'FAILED') return { text: 'The last scan failed', className: 'text-rose-700 dark:text-rose-400' };
  if (p.latestScanStatus !== 'COMPLETED') return { text: 'Scan in progress', className: 'text-muted-foreground' };
  if (p.criticalIssuesCount) {
    return { text: `${count(p.criticalIssuesCount, 'critical problem')} to fix`, className: 'font-semibold text-rose-700 dark:text-rose-400' };
  }
  if (p.highIssuesCount) {
    return { text: `${count(p.highIssuesCount, 'high-risk problem')} to fix`, className: 'text-amber-800 dark:text-amber-400' };
  }
  return { text: p.openIssuesCount ? 'Nothing urgent to fix' : 'Nothing left to fix', className: 'text-muted-foreground' };
}

export default function DashboardPage() {
  const [projects, setProjects] = useState<Project[] | null>(null);
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [error, setError] = useState('');
  const [statsError, setStatsError] = useState('');
  const [query, setQuery] = useState('');
  const [isScanOpen, setIsScanOpen] = useState(false);

  useEffect(() => {
    // Shown together, so that the page doesn't jump when the charts arrive
    const charts = api<DashboardStats>('/api/statistics').then(setStats, (err) => setStatsError(err.message));
    api<Project[]>('/api/projects').then(
      (list) => charts.then(() => setProjects(list)),
      (err) => setError(err.message)
    );
  }, []);

  if (error) {
    return (
      <div className={page}>
        <ErrorNote>Your projects couldn&apos;t be loaded. {error}</ErrorNote>
      </div>
    );
  }
  if (!projects) return <Loading label="Loading your dashboard..." />;

  const hasCharts = stats !== null && stats.scans.length > 0;
  const shown = projects
    .filter((p) => p.name.toLowerCase().includes(query.trim().toLowerCase()))
    .sort((a, b) => b.criticalIssuesCount - a.criticalIssuesCount || b.highIssuesCount - a.highIssuesCount);

  return (
    <div className={cn(page, 'space-y-12 sm:space-y-16')}>
      <div className="relative -mx-1 sm:mx-0 p-5 sm:p-9 rounded-[2rem] sky overflow-hidden">
        <img
          src="/sky/clouds.webp"
          alt=""
          className="absolute left-1/2 -ml-[max(55%,450px)] bottom-0 w-[max(110%,900px)] h-[62%] max-w-none object-cover object-top dark:opacity-30"
        />
        <div className="relative space-y-10 sm:space-y-14">
          <div className="flex flex-wrap items-start justify-between gap-5">
            <h1 className={cn(pageTitle, 'text-white')}>{headline(projects)}</h1>
            {projects.length > 0 && (
              <button type="button" onClick={() => setIsScanOpen(true)} className={cn(secondaryButton, 'border-transparent bg-background dark:bg-primary dark:text-primary-foreground dark:hover:bg-primary-hover')}>
                <Plus aria-hidden className="w-4 h-4" />
                New scan
              </button>
            )}
          </div>
          {hasCharts && <Summary stats={stats} projectCount={projects.length} />}
          {projects.length === 0 && (
            <div className="p-6 sm:p-10 rounded-3xl bg-background dark:bg-surface flex flex-col items-start gap-6">
              <p className="max-w-prose text-lg text-muted-foreground">
                Paste a public GitHub link or upload a .zip. You get a short list of what to fix, with the most serious problems first. Your scores and
                charts appear here after the first scan.
              </p>
              <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
                <button type="button" onClick={() => setIsScanOpen(true)} className={primaryButton}>
                  Scan a project
                </button>
                <Link href="/scanner" className="text-base font-semibold text-foreground underline underline-offset-4">
                  Or paste some code
                </Link>
              </div>
            </div>
          )}
        </div>
      </div>

      {statsError && <ErrorNote>The charts couldn&apos;t be loaded. {statsError}</ErrorNote>}
      {hasCharts && <TrendCharts scans={stats.scans} />}

      {projects.length > 0 && (
        <section aria-labelledby="projects" className="space-y-4">
          <h2 id="projects" className="font-display text-4xl leading-none text-foreground">
            Projects
          </h2>
          {projects.length > 5 && (
            <input
              type="search"
              aria-label="Search projects"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search projects"
              className={cn(field, 'sm:max-w-xs')}
            />
          )}
          {shown.length === 0 && <p className="text-base text-muted-foreground">No projects match.</p>}
          <ul className={cn(panel, 'overflow-hidden divide-y divide-border', shown.length === 0 && 'hidden')}>
            {shown.map((p, i) => {
              const { text, className } = summary(p);
              const isCompleted = p.latestScanStatus === 'COMPLETED';
              const change = isCompleted && p.latestScore !== null && p.previousScore !== null ? p.latestScore - p.previousScore : 0;
              return (
                <li key={p.id} className="flex items-center hover:bg-surface-hover transition-colors animate-rise" style={{ animationDelay: `${Math.min(i, 8) * 60}ms` }}>
                  <Link
                    href={p.latestScanId ? `/scans/${p.latestScanId}` : `/projects/${p.id}`}
                    className="flex-1 min-w-0 p-4 sm:p-5 flex items-center gap-4 sm:gap-5"
                  >
                    <GradeTile grade={isCompleted ? p.latestGrade : null} />
                    <span className="flex-1 min-w-0">
                      <span className="block text-lg font-semibold text-foreground break-words">{p.name}</span>
                      <span className={cn('block text-base', className)}>{text}</span>
                    </span>
                    {isCompleted && (
                      <RiskBars
                        max={32}
                        counts={{
                          CRITICAL: p.criticalIssuesCount,
                          HIGH: p.highIssuesCount,
                          LOW: p.openIssuesCount - p.criticalIssuesCount - p.highIssuesCount,
                        }}
                        className="hidden md:flex justify-end w-64 h-10"
                      />
                    )}
                    <span className="hidden sm:block w-44 text-right text-sm text-muted-foreground">
                      {isCompleted && (
                        <span className="block text-base text-foreground">
                          {p.latestScore} out of 100
                          {change !== 0 && ` (${change > 0 ? 'up' : 'down'} ${Math.abs(change)})`}
                        </span>
                      )}
                      {p.lastScanDate && new Date(p.lastScanDate).toLocaleDateString(undefined, { dateStyle: 'medium' })}
                    </span>
                    <ChevronRight aria-hidden className="w-5 h-5 flex-none text-muted-foreground" />
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {hasCharts && <Breakdown stats={stats} />}

      <NewScanDialog isOpen={isScanOpen} onClose={() => setIsScanOpen(false)} />
    </div>
  );
}
