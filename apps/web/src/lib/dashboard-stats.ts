import { Severity, SEVERITIES } from '@ai-scanner/shared';
import { listChecks } from './finding-text';

/** One completed scan, with the problems it found. Ones in tests or marked as not a problem don't count. */
export interface ScanPoint {
  id: string;
  projectId: string;
  projectName: string;
  at: string;
  score: number;
  urgent: number;
  other: number;
}

export interface DashboardStats {
  /** Oldest first */
  scans: ScanPoint[];
  /** Everything below is about the newest completed scan of each project */
  dealtWith: number;
  severities: { severity: Severity; count: number }[];
  areas: { name: string; urgent: number; other: number }[];
  checks: { id: string; title: string; severity: Severity; count: number }[];
  scores: { name: string; value: number }[];
  languages: { name: string; lines: number }[];
}

export interface TrendPoint extends ScanPoint {
  /** 1 for the first scan */
  number: number;
}

const isUrgent = (severity: string) => severity === 'CRITICAL' || severity === 'HIGH';
export const OPEN_STATUSES = ['OPEN', 'CONFIRMED'];
const NOT_COUNTED = ['FALSE_POSITIVE', 'MUTED', 'IN_TESTS'];

/** The newest item of each project. Items must be oldest first. */
export function newestPerProject<T extends { projectId: string }>(items: T[]): T[] {
  return [...new Map(items.map((item) => [item.projectId, item])).values()];
}

export function countFindings(groups: { scanId: string; severity: string; status: string; count: number }[]) {
  const byScan = new Map<string, { urgent: number; other: number }>();
  for (const { scanId, severity, status, count } of groups) {
    if (NOT_COUNTED.includes(status)) continue;
    const entry = byScan.get(scanId) ?? { urgent: 0, other: 0 };
    entry[isUrgent(severity) ? 'urgent' : 'other'] += count;
    byScan.set(scanId, entry);
  }
  return byScan;
}

/** Splits the open problems by risk, by area and by check */
export function breakDown(groups: { ruleId: string; severity: string; count: number }[]) {
  const areas = listChecks();
  const byArea = new Map<string, { name: string; urgent: number; other: number }>();
  const byCheck = new Map<string, DashboardStats['checks'][number]>();

  for (const { ruleId, severity, count } of groups) {
    const area = areas.find(({ checks }) => checks.some((c) => c.id === ruleId));
    const name = area?.title ?? 'Something else';
    const inArea = byArea.get(name) ?? { name, urgent: 0, other: 0 };
    inArea[isUrgent(severity) ? 'urgent' : 'other'] += count;
    byArea.set(name, inArea);

    const check = byCheck.get(ruleId) ?? {
      id: ruleId,
      title: area?.checks.find((c) => c.id === ruleId)?.title ?? ruleId,
      severity: severity as Severity,
      count: 0,
    };
    check.count += count;
    if (SEVERITIES.indexOf(severity as Severity) < SEVERITIES.indexOf(check.severity)) check.severity = severity as Severity;
    byCheck.set(ruleId, check);
  }

  return {
    severities: SEVERITIES.map((severity) => ({
      severity,
      count: groups.filter((g) => g.severity === severity).reduce((n, g) => n + g.count, 0),
    })),
    areas: [...byArea.values()].sort((a, b) => b.urgent + b.other - a.urgent - a.other),
    checks: [...byCheck.values()].sort((a, b) => b.count - a.count).slice(0, 6),
  };
}

/**
 * What the charts show after each scan. For one project that is the scan itself. For all of them it is
 * the average score and total problems of every project's newest scan at that moment.
 */
export function buildTrend(scans: ScanPoint[], projectId: string): TrendPoint[] {
  if (projectId) return scans.filter((s) => s.projectId === projectId).map((s, i) => ({ ...s, number: i + 1 }));
  const newest = new Map<string, ScanPoint>();
  return scans.map((scan, i) => {
    newest.set(scan.projectId, scan);
    const all = [...newest.values()];
    const sum = (key: 'score' | 'urgent' | 'other') => all.reduce((n, s) => n + s[key], 0);
    return { ...scan, number: i + 1, score: Math.round(sum('score') / all.length), urgent: sum('urgent'), other: sum('other') };
  });
}

/** Round steps from 0 to at least max, for a vertical axis */
export function axisTicks(max: number): number[] {
  const rough = Math.max(1, max) / 4;
  const power = 10 ** Math.floor(Math.log10(rough));
  const step = Math.max(1, [1, 2, 5, 10].find((n) => n * power >= rough)! * power);
  return Array.from({ length: Math.ceil(Math.max(1, max) / step) + 1 }, (_, i) => i * step);
}
