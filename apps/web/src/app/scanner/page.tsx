'use client';

import React, { useState } from 'react';
import { ScanIssue } from '@ai-scanner/shared';
import { ScanSweep } from '@/components/scanner/ScanSweep';
import { ErrorNote } from '@/components/layout/Status';
import { FindingsList } from '@/components/scanner/FindingsList';
import { api } from '@/lib/api';
import { scanHeadline } from '@/lib/finding-text';
import { field, page, pageTitle, panel, primaryButton } from '@/lib/ui';
import { cn } from '@/lib/utils';

const PROJECT_NAME = 'Quick checks';
const SAMPLE = `export async function getUser(req, res) {
  const id = req.query.id;
  const query = "SELECT * FROM users WHERE id = '" + id + "'";
  res.json(await db.query(query));
}
`;
// These describe a whole project, so they mean nothing for one pasted file
const PROJECT_RULES = ['GIT-IGNORE-001', 'DOC-README-001', 'TEST-MISSING-001'];

export default function QuickCheckPage() {
  const [code, setCode] = useState(SAMPLE);
  const [fileName, setFileName] = useState('src/users.ts');
  const [isScanning, setIsScanning] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<{ scanId: string; issues: ScanIssue[] } | null>(null);

  const check = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsScanning(true);
    setError('');
    try {
      // Every check goes into one project, so that they don't fill up the project list
      const projects = await api<any[]>('/api/projects');
      const project = projects.find((p) => p.name === PROJECT_NAME && p.sourceType === 'LOCAL');
      const { scanId } = await api('/api/scan', {
        json: { projectId: project?.id, projectName: PROJECT_NAME, files: [{ path: fileName.trim(), content: code }] },
      });
      const scan = await api(`/api/scans/${scanId}`);
      setResult({ scanId, issues: scan.issues.filter((i: ScanIssue) => !PROJECT_RULES.includes(i.ruleId)) });
    } catch (err: any) {
      setError(`The check didn't finish. ${err.message}`);
    } finally {
      setIsScanning(false);
    }
  };

  const changeStatus = async (issueId: string, status: ScanIssue['status']) => {
    setError('');
    try {
      await api(`/api/issues/${issueId}`, { method: 'PATCH', json: { status } });
      setResult((r) => r && { ...r, issues: r.issues.map((i) => (i.id === issueId ? { ...i, status } : i)) });
      return true;
    } catch (err: any) {
      setError(`That change wasn't saved. ${err.message}`);
      return false;
    }
  };

  return (
    <div className={cn(page, 'space-y-8')}>
      <div>
        <h1 className={pageTitle}>Check a piece of code</h1>
        <p className="mt-3 text-lg text-muted-foreground">Paste one file. The file name tells the scanner which language it is.</p>
      </div>

      <form onSubmit={check} className="space-y-4">
        <div className="flex flex-wrap items-end gap-3">
          <div className="flex-1 basis-64 min-w-0">
            <label htmlFor="file-name" className="block mb-1.5 text-sm font-semibold text-foreground">
              File name
            </label>
            <input
              id="file-name"
              type="text"
              required
              value={fileName}
              onChange={(e) => setFileName(e.target.value)}
              className={cn(field, 'font-mono')}
            />
          </div>
          <button type="submit" disabled={isScanning || !code.trim()} className={primaryButton}>
            {isScanning ? 'Checking...' : 'Check code'}
          </button>
        </div>
        <textarea
          aria-label="Code"
          value={code}
          onChange={(e) => setCode(e.target.value)}
          rows={14}
          spellCheck={false}
          autoCapitalize="off"
          wrap="off"
          className={cn(panel, 'block w-full p-4 sm:p-5 font-mono text-base sm:text-sm leading-relaxed text-foreground resize-y')}
        />
      </form>

      {isScanning && <ScanSweep />}
      {error && <ErrorNote>{error}</ErrorNote>}

      <div aria-live="polite">
        {result && (
          <h2 className="mb-6 font-display text-4xl sm:text-5xl leading-none text-foreground text-balance">{scanHeadline(result.issues)}</h2>
        )}
      </div>
      {result && <FindingsList key={result.scanId} issues={result.issues} onStatusChange={changeStatus} />}
    </div>
  );
}
