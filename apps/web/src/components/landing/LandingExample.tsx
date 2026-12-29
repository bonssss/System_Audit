'use client';

import React, { useState } from 'react';
import { ScanIssue } from '@ai-scanner/shared';
import { FindingsList } from '@/components/scanner/FindingsList';
import { isOpenFinding, scanHeadline } from '@/lib/finding-text';
import { SectionHeading } from './Appear';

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

/** The real findings list with made-up findings, under a storm that clears as they are dealt with. Nothing here is saved. */
export function LandingExample() {
  const [issues, setIssues] = useState(EXAMPLE);
  const storm = issues.filter(isOpenFinding).length / issues.length;

  return (
    <section id="example" className="relative m-3 pt-20 sm:pt-28 pb-10 sm:pb-24 rounded-[2rem] sky-photo overflow-hidden scroll-mt-0">
      <div aria-hidden className="absolute inset-0 bg-[linear-gradient(#1b2430,#333f4e_60%,#4a5868)] transition-opacity duration-1000" style={{ opacity: storm * 0.88 }} />
      <div aria-hidden className="absolute inset-0 rain transition-opacity duration-1000 motion-reduce:hidden" style={{ opacity: storm }} />
      <div aria-hidden className="absolute -top-52 -right-52 sm:-top-60 sm:-right-60 w-96 h-96 sm:w-[46rem] sm:h-[46rem] rounded-full mix-blend-screen bg-[radial-gradient(circle,#fff6cf,rgb(255_236_160/0.5)_28%,transparent_68%)] dark:bg-[radial-gradient(circle,#f3f7ff_0_16%,rgb(150_185_255/0.35)_17%,transparent_60%)] transition-opacity duration-1000" style={{ opacity: storm ? 0 : 1 }} />

      <div className="relative">
        <SectionHeading onSky label="Example report" text="Fix a problem, *clear* the sky">
          This is a report for a small shop. Open a problem, mark it as fixed, and watch the weather.
        </SectionHeading>
        <div className="relative mt-12 mx-3 sm:mx-auto max-w-4xl p-4 sm:p-9 rounded-[1.75rem] bg-background">
          <h3 aria-live="polite" className="mb-7 font-display text-4xl sm:text-5xl leading-none text-balance">
            {scanHeadline(issues)}
          </h3>
          <FindingsList
            issues={issues}
            showFilters={false}
            onStatusChange={async (id, status) => {
              setIssues((current) => current.map((i) => (i.id === id ? { ...i, status } : i)));
              return true;
            }}
          />
        </div>
      </div>
    </section>
  );
}
