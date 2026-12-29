'use client';

import React, { useState } from 'react';
import { ScanIssue } from '@ai-scanner/shared';
import { FindingsList } from '@/components/scanner/FindingsList';
import { scanHeadline } from '@/lib/finding-text';

const issue = (
  id: string,
  severity: ScanIssue['severity'],
  ruleId: string,
  title: string,
  filePath: string,
  startLine: number,
  snippet?: string,
  description = ''
): ScanIssue => ({
  id,
  severity,
  ruleId,
  title,
  description,
  category: 'SECURITY',
  location: { filePath, startLine, endLine: startLine, snippet },
  status: 'OPEN',
  createdAt: '',
});

const EXAMPLE = [
  issue('sql', 'CRITICAL', 'SEC-SQLI-001', '', 'src/orders.ts', 42, `db.query("SELECT * FROM orders WHERE user_id = '" + userId + "'")`),
  issue('eval', 'CRITICAL', 'SEC-CMDI-001', '', 'src/thumbnails.ts', 18, 'execSync(`convert ${upload.name} thumb.png`)'),
  issue('loop', 'HIGH', 'PERF-NPLUS1-001', '', 'src/invoices.ts', 27, 'const lines = await prisma.line.findMany({ where: { invoiceId: invoice.id } });'),
  issue(
    'dep',
    'HIGH',
    'DEP-VULN-001',
    'Vulnerable Dependency: lodash (CVE-2021-23337)',
    'package.json',
    1,
    undefined,
    'Command injection via the template function. Installed version 4.17.19 is affected; fixed in 4.17.21.'
  ),
  issue('tag', 'MEDIUM', 'DOCK-TAG-001', '', 'Dockerfile', 1, 'FROM node:latest'),
];

/** The real findings list with made-up findings. Nothing here is saved. */
export function LandingExample() {
  const [issues, setIssues] = useState(EXAMPLE);
  return (
    <div className="p-5 sm:p-8 rounded-2xl border border-border bg-background text-foreground shadow-2xl">
      <p className="mb-2 text-base text-muted-foreground">Example report. Try the buttons.</p>
      <h2 aria-live="polite" className="mb-6 text-2xl sm:text-3xl font-bold tracking-tight text-balance">
        {scanHeadline(issues)}
      </h2>
      <FindingsList
        issues={issues}
        showFilters={false}
        onStatusChange={async (id, status) => {
          setIssues((current) => current.map((i) => (i.id === id ? { ...i, status } : i)));
          return true;
        }}
      />
    </div>
  );
}
