'use client';

import React, { use, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ScanIssue, Scores } from '@ai-scanner/shared';
import { Header } from '@/components/layout/Header';
import { ScanProgressBar } from '@/components/layout/ScanProgressBar';
import { DependencyTable } from '@/components/scanner/DependencyTable';
import { ExportMenu } from '@/components/scanner/ExportMenu';
import { FindingsList } from '@/components/scanner/FindingsList';
import { ScanOverview } from '@/components/scanner/ScanOverview';
import { UploadModal } from '@/components/scanner/UploadModal';
import { isOpenFinding, scanHeadline } from '@/lib/finding-text';
import { cn } from '@/lib/utils';

type Tab = 'findings' | 'dependencies' | 'overview';

export default function ScanDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const [scan, setScan] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [actionError, setActionError] = useState('');
  const [activeTab, setActiveTab] = useState<Tab>('findings');
  const [isRescanning, setIsRescanning] = useState(false);
  const [isUploadOpen, setIsUploadOpen] = useState(false);

  const fetchScan = useCallback(async () => {
    try {
      setIsLoading(true);
      setLoadError('');
      const res = await fetch(`/api/scans/${id}`);
      const data = await res.json();
      if (data.success && data.data) {
        setScan(data.data);
      } else {
        setLoadError(data.error || 'The scan could not be loaded.');
      }
    } catch {
      setLoadError('The scan could not be loaded. Check your connection.');
    } finally {
      setIsLoading(false);
    }
  }, [id]);

  useEffect(() => {
    fetchScan();
  }, [fetchScan]);

  const changeStatus = async (issueId: string, status: ScanIssue['status']) => {
    setActionError('');
    try {
      const res = await fetch(`/api/issues/${issueId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.error);
      setScan((current: any) => ({
        ...current,
        issues: current.issues.map((i: ScanIssue) => (i.id === issueId ? { ...i, status } : i)),
      }));
      return true;
    } catch (err: any) {
      setActionError(`That change wasn't saved. ${err.message || ''}`);
      return false;
    }
  };

  const scanAgain = async () => {
    setActionError('');
    // Uploaded code isn't kept, so only repositories can be scanned again without a new file
    if (!scan.project.repositoryUrl) {
      setIsUploadOpen(true);
      return;
    }
    setIsRescanning(true);
    try {
      const res = await fetch('/api/scan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ projectId: scan.project.id, gitUrl: scan.project.repositoryUrl }),
      });
      const data = await res.json();
      if (!data.success) throw new Error(data.error);
      router.push(`/scans/${data.data.scanId}`);
    } catch (err: any) {
      setActionError(`The scan didn't finish. ${err.message || ''}`);
      setIsRescanning(false);
    }
  };

  if (isLoading) {
    return (
      <div role="status" className="flex-1 flex flex-col items-center justify-center min-h-[60vh] space-y-4">
        <div className="w-10 h-10 border-4 border-foreground border-t-transparent rounded-full animate-spin" />
        <p className="text-base text-muted-foreground">Loading the scan...</p>
      </div>
    );
  }

  if (!scan) {
    return (
      <div className="flex-1 p-12 text-center max-w-md mx-auto space-y-4">
        <h1 className="text-xl font-bold text-foreground">This scan can&apos;t be shown</h1>
        <p className="text-base text-muted-foreground">{loadError}</p>
        <div className="flex items-center justify-center gap-2 pt-2">
          <button
            type="button"
            onClick={fetchScan}
            className="min-h-11 px-4 rounded-lg bg-foreground text-background text-sm font-semibold hover:opacity-90"
          >
            Try again
          </button>
          <Link
            href="/dashboard"
            className="min-h-11 px-4 inline-flex items-center rounded-lg border border-border bg-surface text-sm font-semibold text-foreground hover:bg-surface-hover"
          >
            Go to dashboard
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
    <div className="flex-1 flex flex-col pb-20">
      <Header title={scan.project.name} />

      <div className="w-full max-w-6xl px-4 sm:px-6 lg:px-8 pt-6 sm:pt-8 space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-5">
          <div className="flex-1 basis-96 min-w-0">
            <p className="mb-2 text-base text-muted-foreground">
              <Link href={`/projects/${scan.project.id}`} className="font-semibold text-foreground hover:underline">
                {scan.project.name}
              </Link>
              , scanned {new Date(scan.createdAt).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}
            </p>
            <h2 className="text-3xl sm:text-4xl font-bold tracking-tight text-foreground text-balance">
              {isCompleted ? scanHeadline(issues) : scan.status === 'FAILED' ? 'This scan failed' : 'Scan in progress'}
            </h2>
          </div>
          <div className="flex gap-2">
            {isCompleted && <ExportMenu scanId={scan.id} />}
            <button
              type="button"
              onClick={scanAgain}
              disabled={isRescanning}
              className="min-h-11 px-4 rounded-lg bg-foreground text-background text-sm font-semibold hover:opacity-90 disabled:opacity-50"
            >
              {isRescanning ? 'Scanning...' : 'Scan again'}
            </button>
          </div>
        </div>

        {actionError && (
          <p role="alert" className="p-4 rounded-xl border border-rose-500/40 bg-rose-500/10 text-base text-foreground">
            {actionError}
          </p>
        )}

        {scan.status === 'RUNNING' && <ScanProgressBar scanId={scan.id} onComplete={fetchScan} />}

        {!isCompleted && (
          <p className="clean-card p-6 text-base text-foreground">
            {scan.status === 'FAILED'
              ? `There are no results to show. ${scan.errorMessage || ''}`
              : 'Results appear here when the scan finishes.'}
          </p>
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
                      ? 'border-foreground text-foreground'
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

      <UploadModal isOpen={isUploadOpen} onClose={() => setIsUploadOpen(false)} projectId={scan.project.id} />
    </div>
  );
}
