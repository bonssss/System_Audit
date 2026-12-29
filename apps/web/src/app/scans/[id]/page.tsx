'use client';

import React, { useEffect, useState, use } from 'react';
import Link from 'next/link';
import { Header } from '@/components/layout/Header';
import { ProjectScoreDial } from '@/components/charts/ProjectScoreDial';
import { RadarMetricsChart } from '@/components/charts/RadarMetricsChart';
import { SeverityBarChart } from '@/components/charts/SeverityBarChart';
import { LanguageDonutChart } from '@/components/charts/LanguageDonutChart';
import { IssueTable } from '@/components/scanner/IssueTable';
import { CodeViewer } from '@/components/scanner/CodeViewer';
import { ArchitectureGraph } from '@/components/scanner/ArchitectureGraph';
import { DependencyTable } from '@/components/scanner/DependencyTable';
import { ExportCenter } from '@/components/scanner/ExportCenter';
import { ScanProgressBar } from '@/components/layout/ScanProgressBar';
import {
  LayoutDashboard,
  ShieldAlert,
  FileCode2,
  Network,
  PackageSearch,
  FileText,
  Clock,
  ArrowLeft,
  Share2,
  RefreshCw,
  Sparkles,
} from 'lucide-react';
import { ScanResult, Scores } from '@ai-scanner/shared';
import { getSeverityColor } from '@/lib/utils';

export default function ScanDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const [scan, setScan] = useState<any>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [activeTab, setActiveTab] = useState<'OVERVIEW' | 'ISSUES' | 'CODE' | 'ARCH' | 'DEPS' | 'REPORTS'>('OVERVIEW');
  const [selectedFileForViewer, setSelectedFileForViewer] = useState<string>('');
  const [selectedLineForViewer, setSelectedLineForViewer] = useState<number>(1);

  const fetchScan = async () => {
    try {
      setIsLoading(true);
      setErrorMsg('');
      const res = await fetch(`/api/scans/${id}`);
      const data = await res.json();
      if (data.success && data.data) {
        setScan(data.data);
      } else {
        setErrorMsg(data.error || 'The requested scan could not be loaded.');
      }
    } catch (err: any) {
      console.error('Failed to fetch scan', err);
      setErrorMsg(err.message || 'Network error while loading scan details.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchScan();
  }, [id]);

  if (isLoading) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center min-h-[60vh] space-y-4">
        <div className="w-10 h-10 border-4 border-foreground border-t-transparent rounded-full animate-spin" />
        <p className="text-xs text-muted-foreground font-mono">Loading code scan audit artifacts...</p>
      </div>
    );
  }

  if (!scan) {
    return (
      <div className="flex-1 p-12 text-center max-w-md mx-auto space-y-4">
        <div className="w-12 h-12 rounded-2xl bg-muted/40 border border-border flex items-center justify-center mx-auto text-muted-foreground">
          <ShieldAlert className="w-6 h-6" />
        </div>
        <h2 className="text-lg font-bold text-foreground">Scan Not Found</h2>
        <p className="text-xs text-muted-foreground leading-relaxed">
          {errorMsg || 'The requested scan ID could not be loaded from the database.'}
        </p>
        <div className="flex items-center justify-center gap-3 pt-2">
          <button
            onClick={fetchScan}
            className="px-4 py-2 bg-foreground text-background hover:opacity-90 rounded-xl text-xs font-bold transition-all shadow-sm flex items-center gap-2"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Retry</span>
          </button>
          <Link
            href="/dashboard"
            className="px-4 py-2 bg-surface hover:bg-surface-hover border border-border rounded-xl text-xs font-semibold text-foreground transition-colors"
          >
            Return to Dashboard
          </Link>
        </div>
      </div>
    );
  }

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

  // Source files are not stored, so only the lines quoted by findings can be shown
  const linesByFile = new Map<string, Map<number, string | null>>();
  for (const f of scan.files || []) {
    linesByFile.set(f.filePath, new Map());
  }
  for (const { location } of scan.issues || []) {
    const fileLines = linesByFile.get(location.filePath) ?? new Map<number, string | null>();
    fileLines.set(location.startLine, location.snippet || fileLines.get(location.startLine) || null);
    linesByFile.set(location.filePath, fileLines);
  }
  const codeFiles = Array.from(linesByFile, ([filePath, fileLines]) => ({
    filePath,
    lines: Array.from(fileLines, ([number, text]) => ({ number, text })).sort((x, y) => x.number - y.number),
  }));

  const handleSelectFileLocation = (filePath: string, line: number) => {
    setSelectedFileForViewer(filePath);
    setSelectedLineForViewer(line);
    setActiveTab('CODE');
  };

  return (
    <div className="flex-1 flex flex-col pb-20">
      <Header
        title={scan.project?.name || 'Scan Analysis'}
        subtitle={`Scan ID: ${scan.id} • Date: ${new Date(scan.createdAt).toLocaleString()} • Duration: ${scan.durationMs}ms`}
      />

      <div className="px-4 sm:px-6 lg:px-8 pt-4 sm:pt-6 space-y-6 max-w-7xl">
        {/* Navigation Breadcrumb & Actions */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <Link
              href="/dashboard"
              className="p-2 rounded-xl bg-surface border border-border text-muted-foreground hover:text-foreground transition-colors flex-shrink-0"
            >
              <ArrowLeft className="w-4 h-4" />
            </Link>
            <div className="min-w-0">
              <div className="text-xs text-muted-foreground font-mono truncate">
                Projects / {scan.project?.name || 'Project'} / Scans
              </div>
              <h2 className="text-lg sm:text-xl font-extrabold text-foreground tracking-tight truncate">
                {scan.project?.name} Audit Overview
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={() => setActiveTab('REPORTS')}
              className="flex items-center gap-2 bg-surface hover:bg-surface-hover text-foreground border border-border text-xs font-semibold px-4 py-2 rounded-xl transition-all shadow-sm flex-shrink-0"
            >
              <FileText className="w-4 h-4 text-foreground" />
              <span>Export Audit</span>
            </button>
          </div>
        </div>

        {/* Live Scan Status Bar if Running */}
        {scan.status === 'RUNNING' && (
          <ScanProgressBar scanId={scan.id} onComplete={fetchScan} />
        )}

        {/* Tab Navigation Menu */}
        <div className="flex items-center gap-2 border-b border-border pb-2 overflow-x-auto text-xs font-semibold scrollbar-none flex-nowrap">
          {[
            { id: 'OVERVIEW', label: 'Overview & Scores', icon: LayoutDashboard },
            { id: 'ISSUES', label: `Issues (${scan.issues?.length || 0})`, icon: ShieldAlert },
            { id: 'CODE', label: 'Interactive Code Viewer', icon: FileCode2 },
            { id: 'ARCH', label: 'Architecture & Graphs', icon: Network },
            { id: 'DEPS', label: `Dependencies (${scan.dependencies?.length || 0})`, icon: PackageSearch },
            { id: 'REPORTS', label: 'Compliance Reports & Export', icon: FileText },
          ].map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;

            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as any)}
                className={`flex items-center gap-2 px-4 py-2.5 rounded-xl transition-all whitespace-nowrap ${
                  isActive
                    ? 'bg-foreground text-background font-bold shadow-sm'
                    : 'text-muted-foreground hover:text-foreground hover:bg-surface-hover'
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {/* Tab 1: OVERVIEW */}
        {activeTab === 'OVERVIEW' && (
          <div className="space-y-6">
            {/* Unfinished scans still carry the database default scores of 100 */}
            {scan.status === 'COMPLETED' ? (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <ProjectScoreDial scores={scores} />
                <RadarMetricsChart scores={scores} />
              </div>
            ) : (
              <div className="clean-card p-6 text-sm text-foreground">
                {scan.status === 'FAILED'
                  ? `This scan failed, so it has no scores. ${scan.errorMessage || ''}`
                  : 'This scan has not finished, so it has no scores yet.'}
              </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <SeverityBarChart issues={scan.issues || []} />
              <LanguageDonutChart languages={scan.languages || []} />
            </div>

            {/* Quick Issues Preview */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-foreground flex items-center gap-2">
                  <ShieldAlert className="w-4 h-4 text-rose-600 dark:text-rose-400" />
                  <span>Top Findings & Security Vulnerabilities</span>
                </h3>
                <button
                  onClick={() => setActiveTab('ISSUES')}
                  className="text-xs text-foreground font-semibold hover:underline"
                >
                  View all {scan.issues?.length || 0} issues →
                </button>
              </div>

              <IssueTable
                issues={(scan.issues || []).slice(0, 5)}
                onSelectFileLocation={handleSelectFileLocation}
              />
            </div>
          </div>
        )}

        {/* Tab 2: ISSUES */}
        {activeTab === 'ISSUES' && (
          <IssueTable
            issues={scan.issues || []}
            onSelectFileLocation={handleSelectFileLocation}
          />
        )}

        {/* Tab 3: CODE VIEWER */}
        {activeTab === 'CODE' && (
          <CodeViewer
            files={codeFiles}
            issues={scan.issues || []}
            initialSelectedFile={selectedFileForViewer}
            initialSelectedLine={selectedLineForViewer}
          />
        )}

        {/* Tab 4: ARCHITECTURE */}
        {activeTab === 'ARCH' && (
          scan.architecture ? (
            <ArchitectureGraph architecture={scan.architecture} />
          ) : (
            <div className="clean-card p-12 text-center text-xs text-muted-foreground">
              No architecture data was recorded for this scan.
            </div>
          )
        )}

        {/* Tab 5: DEPENDENCIES */}
        {activeTab === 'DEPS' && (
          <DependencyTable dependencies={scan.dependencies || []} />
        )}

        {/* Tab 6: REPORTS */}
        {activeTab === 'REPORTS' && (
          <ExportCenter scanId={scan.id} projectName={scan.project?.name || 'Project'} />
        )}
      </div>
    </div>
  );
}
