'use client';

import React, { use, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { ScanIssue, Scores } from '@ai-scanner/shared';
import { SkyHeader } from '@/components/layout/SkyHeader';
import { ErrorNote, Loading } from '@/components/layout/Status';
import { RiskBars } from '@/components/scanner/RiskBars';
import { DependencyTable } from '@/components/scanner/DependencyTable';
import { ExportMenu } from '@/components/scanner/ExportMenu';
import { FindingsList } from '@/components/scanner/FindingsList';
import { ScanAgainButton } from '@/components/scanner/ScanAgainButton';
import { ScanOverview } from '@/components/scanner/ScanOverview';
import { api } from '@/lib/api';
import { isOpenFinding, scanHeadline } from '@/lib/finding-text';
import { page, pageTitle, panel, primaryButton, secondaryButton } from '@/lib/ui';
import { cn } from '@/lib/utils';

const POLL_MS = 4000;

type Tab = 'findings' | 'dependencies' | 'overview';

export default function ScanDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [scan, setScan] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [actionError, setActionError] = useState('');
  const [activeTab, setActiveTab] = useState<Tab>('findings');

  const fetchScan = useCallback(async () => {
    try {
      setIsLoading(true);
      setLoadError('');
      setScan(await api(`/api/scans/${id}`));
    } catch (err: any) {
      setLoadError(err.message);
    } finally {
      setIsLoading(false);
    }
  }, [id]);

  useEffect(() => {
    fetchScan();
  }, [fetchScan]);

  const isRunning = scan?.status === 'RUNNING' || scan?.status === 'PENDING';
  useEffect(() => {
    if (!isRunning) return;
    const timer = setInterval(() => {
      // Failed checks are ignored: the next one may work
      api(`/api/scans/${id}`).then(setScan, () => {});
    }, POLL_MS);
    return () => clearInterval(timer);
  }, [id, isRunning]);

  const changeStatus = async (issueId: string, status: ScanIssue['status']) => {
    setActionError('');
    try {
      await api(`/api/issues/${issueId}`, { method: 'PATCH', json: { status } });
      setScan((current: any) => ({
        ...current,
        issues: current.issues.map((i: ScanIssue) => (i.id === issueId ? { ...i, status } : i)),
      }));
      return true;
    } catch (err: any) {
      setActionError(`That change wasn't saved. ${err.message}`);
      return false;
    }
  };

  if (isLoading) {
    return <Loading label="Loading the scan..." />;
  }

  if (!scan) {
    return (
      <div className="flex-1 p-12 text-center max-w-xl mx-auto space-y-5">
        <h1 className={pageTitle}>This scan can&apos;t be shown</h1>
        <p className="text-base text-muted-foreground">{loadError}</p>
        <div className="flex items-center justify-center gap-2 pt-2">
          <button
            type="button"
            onClick={fetchScan}
            className={primaryButton}
          >
            Try again
          </button>
          <Link
            href="/dashboard"
            className={secondaryButton}
          >
            See all projects
          </Link>
        </div>
      </div>
    );
  }

  const issues: ScanIssue[] = scan.issues ?? [];
  const dependencies = scan.dependencies ?? [];
  const isCompleted = scan.status === 'COMPLETED';
  // Unfinished scans still carry the database default scores of 100, so these are only shown when completed
  const scores: Scores = {
    overall: scan.overallScore,
    grade: scan.grade,
    security: scan.securityScore,
    quality: scan.qualityScore,
    performance: scan.perfScore,
    architecture: scan.archScore,
    maintainability: scan.maintainabilityScore,
    documentation: scan.docScore,
    testing: scan.testScore,
  };
  const tabs: { id: Tab; label: string }[] = [
    { id: 'findings', label: `Findings (${issues.filter(isOpenFinding).length})` },
    { id: 'dependencies', label: `Dependencies (${dependencies.length})` },
    { id: 'overview', label: 'Overview' },
  ];

  return (
    <div className={cn(page, 'space-y-6')}>
        <SkyHeader
          above={
            <>
              <Link href={`/projects/${scan.project.id}`} className="font-semibold underline underline-offset-4">
                {scan.project.name}
              </Link>
              , scanned {new Date(scan.createdAt).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}
            </>
          }
          title={isCompleted ? scanHeadline(issues) : scan.status === 'FAILED' ? 'This scan failed' : 'Scan in progress'}
          actions={
            <>
              {isCompleted && <ExportMenu scanId={scan.id} />}
              <ScanAgainButton project={scan.project} onError={setActionError} />
            </>
          }
        />

        {isCompleted && issues.some(isOpenFinding) && (
          <RiskBars
            max={150}
            counts={issues.filter(isOpenFinding).reduce<Record<string, number>>((n, i) => ({ ...n, [i.severity]: (n[i.severity] ?? 0) + 1 }), {})}
            className="h-16"
          />
        )}

        {actionError && (
          <ErrorNote>{actionError}</ErrorNote>
        )}

        {!isCompleted && (
          <p className={cn(panel, 'p-6 text-base text-foreground')}>
            {scan.status === 'FAILED'
              ? `There are no results to show. ${scan.errorMessage || ''}`
              : 'Results appear here when the scan finishes.'}
          </p>
        )}

        {isCompleted && scan.notices?.length > 0 && (
          <p className={cn(panel, 'p-5 text-base text-foreground')}>{scan.notices.join(' ')}</p>
        )}

        {isCompleted && (
          <>
            <div className="flex flex-wrap gap-x-6 border-b border-border">
              {tabs.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  aria-pressed={activeTab === tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={cn(
                    'min-h-12 -mb-px border-b-2 text-base font-semibold transition-colors',
                    activeTab === tab.id
                      ? 'border-brand text-foreground'
                      : 'border-transparent text-muted-foreground hover:text-foreground'
                  )}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            {/* Kept mounted so that filters and the open finding survive a look at another tab */}
            <div hidden={activeTab !== 'findings'}>
              <FindingsList key={scan.id} issues={issues} onStatusChange={changeStatus} />
            </div>
            {activeTab === 'dependencies' && <DependencyTable dependencies={dependencies} />}
            {activeTab === 'overview' && (
              <ScanOverview
                scores={scores}
                hasCritical={issues.some((i) => i.severity === 'CRITICAL')}
                statistics={scan.statistics}
                languages={scan.languages ?? []}
                architecture={scan.architecture}
              />
            )}
          </>
        )}
    </div>
  );
}
