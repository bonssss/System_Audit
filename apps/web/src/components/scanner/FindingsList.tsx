'use client';

import React, { useEffect, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { ScanIssue, SEVERITIES, Severity } from '@ai-scanner/shared';
import { describeFinding, describeLocation, isOpenFinding } from '@/lib/finding-text';
import { field, panel, primaryButton, secondaryButton } from '@/lib/ui';
import { cn, getSeverityColor } from '@/lib/utils';

const PAGE_SIZE = 50;
const LABELS: Record<Severity, string> = {
  CRITICAL: 'Critical',
  HIGH: 'High',
  MEDIUM: 'Medium',
  LOW: 'Low',
  INFO: 'Info',
};
const isUrgent = (issue: ScanIssue) => issue.severity === 'CRITICAL' || issue.severity === 'HIGH';

const GROUPS = [
  { id: 'first', title: 'Fix these first', hint: 'Critical and high risk', has: (i: ScanIssue) => isOpenFinding(i) && isUrgent(i) },
  { id: 'later', title: 'Fix when you can', hint: 'Lower risk', has: (i: ScanIssue) => isOpenFinding(i) && !isUrgent(i) },
  { id: 'done', title: 'Dealt with', hint: 'Fixed or not a problem', has: (i: ScanIssue) => !isOpenFinding(i) && i.status !== 'IN_TESTS' },
  { id: 'tests', title: 'In your tests', hint: 'Often there on purpose, so these don’t count', has: (i: ScanIssue) => i.status === 'IN_TESTS' },
];

interface FindingsListProps {
  /** Most severe first */
  issues: ScanIssue[];
  /** Saves the status and resolves to whether that worked */
  onStatusChange: (issueId: string, status: ScanIssue['status']) => Promise<boolean>;
  showFilters?: boolean;
}

export function FindingsList({ issues, onStatusChange, showFilters = true }: FindingsListProps) {
  const [severity, setSeverity] = useState<Severity | 'ALL'>('ALL');
  const [query, setQuery] = useState('');
  const [openId, setOpenId] = useState(() => issues.find(isOpenFinding)?.id ?? '');
  const [focusId, setFocusId] = useState('');
  const [savingId, setSavingId] = useState('');
  const [limits, setLimits] = useState<Record<string, number>>({});

  // A finding moves to another group once dealt with, which would lose the keyboard position
  useEffect(() => {
    if (!focusId) return;
    document.getElementById(`finding-${focusId}`)?.focus();
    setFocusId('');
  }, [focusId]);

  const open = issues.filter(isOpenFinding);
  const search = query.trim().toLowerCase();
  const matching = issues.filter((issue) => {
    if (severity !== 'ALL' && issue.severity !== severity) return false;
    if (!search) return true;
    const text = [describeFinding(issue).title, issue.title, issue.location.filePath, issue.ruleId, issue.cwe ?? ''];
    return text.join(' ').toLowerCase().includes(search);
  });

  const changeStatus = async (issue: ScanIssue, status: ScanIssue['status']) => {
    setSavingId(issue.id);
    const saved = await onStatusChange(issue.id, status);
    setSavingId('');
    if (!saved) return;
    const next = status === 'OPEN' ? issue : matching.find((i) => i.id !== issue.id && isOpenFinding(i));
    setOpenId(next?.id ?? '');
    setFocusId(next?.id ?? issue.id);
  };

  if (issues.length === 0) {
    return (
      <p className={cn(panel, 'p-8 text-center text-base text-muted-foreground')}>
        The scanner found nothing to report. It can miss problems, so keep reviewing and testing your code.
      </p>
    );
  }

  return (
    <div className="space-y-7">
      {showFilters && (
        <div className="flex flex-wrap items-center gap-2">
        {(['ALL', ...SEVERITIES] as const).map((level) => {
          const count = level === 'ALL' ? open.length : open.filter((i) => i.severity === level).length;
          if (level !== 'ALL' && level !== severity && !issues.some((i) => i.severity === level)) return null;
          const active = severity === level;
          return (
            <button
              key={level}
              type="button"
              aria-pressed={active}
              onClick={() => setSeverity(level)}
              className={cn(
                'min-h-[2.75rem] px-4 rounded-xl border text-[0.9375rem] font-medium transition-colors',
                active
                  ? 'bg-secondary text-foreground border-foreground'
                  : 'bg-background border-border-strong hover:bg-surface-hover',
                !active && level !== 'ALL' && getSeverityColor(level).text
              )}
            >
              {level === 'ALL' ? 'All' : LABELS[level]} {count}
            </button>
          );
        })}
        <input
          type="search"
          aria-label="Search findings"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search by problem or file"
          className={cn(field, 'w-auto flex-1 basis-56')}
        />
      </div>
      )}

      {matching.length === 0 && (
        <p className={cn(panel, 'p-8 text-center text-base text-muted-foreground')}>
          No findings match. Try another word or choose All.
        </p>
      )}

      {GROUPS.map((group) => {
        const items = matching.filter(group.has);
        if (items.length === 0) return null;
        const limit = limits[group.id] ?? PAGE_SIZE;

        return (
          <section key={group.id} className="space-y-3">
            <div className="flex flex-wrap items-baseline gap-x-3">
              <h3 className="font-display text-3xl leading-tight text-foreground">{group.title}</h3>
              <span className="text-sm text-muted-foreground">{group.hint}</span>
            </div>
            <div className={cn(panel, 'overflow-hidden divide-y divide-border')}>
              {items.slice(0, limit).map((issue) => (
                <Finding
                  key={issue.id}
                  issue={issue}
                  isExpanded={openId === issue.id}
                  isSaving={savingId === issue.id}
                  onToggle={() => setOpenId(openId === issue.id ? '' : issue.id)}
                  onStatus={(status) => changeStatus(issue, status)}
                />
              ))}
            </div>
            {items.length > limit && (
              <button
                type="button"
                onClick={() => setLimits({ ...limits, [group.id]: limit + PAGE_SIZE })}
                className={secondaryButton}
              >
                Show {Math.min(PAGE_SIZE, items.length - limit)} more of {items.length}
              </button>
            )}
          </section>
        );
      })}
    </div>
  );
}

interface FindingProps {
  issue: ScanIssue;
  isExpanded: boolean;
  isSaving: boolean;
  onToggle: () => void;
  onStatus: (status: ScanIssue['status']) => void;
}

function Finding({ issue, isExpanded, isSaving, onToggle, onStatus }: FindingProps) {
  const [copyLabel, setCopyLabel] = useState('Copy example');
  const text = describeFinding(issue);
  const isOpen = isOpenFinding(issue);

  const copy = async (example: string) => {
    try {
      await navigator.clipboard.writeText(example);
      setCopyLabel('Copied');
    } catch {
      setCopyLabel('Copy failed');
    }
    setTimeout(() => setCopyLabel('Copy example'), 2000);
  };

  return (
    <article>
      <h4>
        <button
          id={`finding-${issue.id}`}
          type="button"
          aria-expanded={isExpanded}
          onClick={onToggle}
          className="w-full min-h-16 px-4 sm:px-5 py-3 flex items-center gap-4 text-left text-base text-foreground hover:bg-surface-hover transition-colors"
        >
          <span className="flex-1 min-w-0 flex flex-wrap items-baseline gap-x-4 gap-y-0.5">
            <span className={cn('w-16 flex-none text-sm font-bold', isOpen ? getSeverityColor(issue.severity).text : 'text-muted-foreground')}>
              {LABELS[issue.severity] ?? issue.severity}
            </span>
            <span className="flex-1 basis-64 min-w-0 font-semibold break-words">{text.title}</span>
            <span className="max-w-full font-mono text-sm text-muted-foreground break-all">{describeLocation(issue.location)}</span>
          </span>
          <ChevronDown aria-hidden className={cn('w-5 h-5 flex-none transition-transform', isExpanded && 'rotate-180')} />
        </button>
      </h4>

      {isExpanded && (
        <div className="px-4 sm:px-5 pt-2 pb-6 space-y-5">
          <div className="grid md:grid-cols-2 gap-5 md:gap-10 text-base">
            <div>
              <h5 className="mb-1 text-sm font-bold text-foreground">Why it matters</h5>
              <p className="text-muted-foreground break-words">{text.why}</p>
            </div>
            <div>
              <h5 className="mb-1 text-sm font-bold text-foreground">How to fix it</h5>
              <p className="text-muted-foreground break-words">{text.fix}</p>
            </div>
          </div>

          {(issue.location.snippet || text.example) && (
            <div className="border border-border rounded-xl overflow-hidden divide-y divide-border">
              {issue.location.snippet && <CodeLine label="Your code" code={issue.location.snippet} className="bg-rose-500/5" />}
              {text.example && <CodeLine label="Example of a fix" code={text.example} className="bg-emerald-500/5" />}
            </div>
          )}

          <div className="flex flex-wrap items-center gap-2">
            {isOpen || issue.status === 'IN_TESTS' ? (
              <>
                <button
                  type="button"
                  disabled={isSaving}
                  onClick={() => onStatus('RESOLVED')}
                  className={isOpen ? primaryButton : secondaryButton}
                >
                  Mark as fixed
                </button>
                <button type="button" disabled={isSaving} onClick={() => onStatus('FALSE_POSITIVE')} className={secondaryButton}>
                  Not a problem
                </button>
              </>
            ) : (
              <button type="button" disabled={isSaving} onClick={() => onStatus('OPEN')} className={secondaryButton}>
                Reopen
              </button>
            )}
            {text.example && (
              <button type="button" onClick={() => copy(text.example!)} className={secondaryButton}>
                <span aria-live="polite">{copyLabel}</span>
              </button>
            )}
            <span className="text-sm text-muted-foreground">
              {issue.status === 'RESOLVED' && 'Marked as fixed'}
              {(issue.status === 'FALSE_POSITIVE' || issue.status === 'MUTED') && 'Marked as not a problem'}
            </span>
          </div>
        </div>
      )}
    </article>
  );
}

function CodeLine({ label, code, className }: { label: string; code: string; className: string }) {
  return (
    <div className={cn('px-4 py-3', className)}>
      <div className="mb-1 text-sm text-muted-foreground">{label}</div>
      <pre className="overflow-x-auto text-sm text-foreground">
        <code>{code}</code>
      </pre>
    </div>
  );
}
