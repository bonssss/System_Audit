'use client';

import React, { useState } from 'react';
import { DependencyItem } from '@ai-scanner/shared';

export function DependencyTable({ dependencies }: { dependencies: DependencyItem[] }) {
  const [query, setQuery] = useState('');

  const affected = dependencies.filter((d) => d.vulnerabilities.length > 0);
  const search = query.trim().toLowerCase();
  const shown = [...affected, ...dependencies.filter((d) => d.vulnerabilities.length === 0)].filter((d) =>
    [d.name, d.ecosystem, ...d.vulnerabilities.map((v) => v.cve)].join(' ').toLowerCase().includes(search)
  );

  if (dependencies.length === 0) {
    return (
      <p className="clean-card p-8 text-center text-base text-muted-foreground">
        No package list was found, such as package.json or requirements.txt.
      </p>
    );
  }

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-xl font-bold text-foreground">
          {affected.length === 0
            ? `No known problems in ${dependencies.length} package${dependencies.length === 1 ? '' : 's'}`
            : `${affected.length} of ${dependencies.length} package${dependencies.length === 1 ? '' : 's'} need${affected.length === 1 ? 's' : ''} an update`}
        </h3>
        <input
          type="search"
          aria-label="Search packages"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search packages"
          className="w-full sm:w-64 min-h-11 px-3.5 rounded-lg border border-border bg-surface text-base text-foreground placeholder:text-muted-foreground focus:outline-none focus:border-foreground"
        />
      </div>
      <p className="max-w-prose text-base text-muted-foreground">
        Packages are checked against a short built-in list, so &quot;No match&quot; doesn&apos;t mean a package is safe.
      </p>

      <div className="bg-surface border border-border rounded-2xl overflow-x-auto">
        <table className="w-full min-w-[620px] text-left text-base text-foreground">
          <thead className="text-sm text-muted-foreground border-b border-border">
            <tr>
              <th scope="col" className="py-3 px-5 font-semibold">Package</th>
              <th scope="col" className="py-3 px-5 font-semibold">Version</th>
              <th scope="col" className="py-3 px-5 font-semibold">Known problems</th>
              <th scope="col" className="py-3 px-5 font-semibold">What to do</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {shown.map((dep) => {
              const fixes = [...new Set(dep.vulnerabilities.map((v) => v.fixedIn).filter(Boolean))];
              return (
                <tr key={dep.id}>
                  <th scope="row" className="py-3.5 px-5 font-semibold">
                    {dep.name} <span className="text-sm font-normal text-muted-foreground">{dep.ecosystem}</span>
                  </th>
                  <td className="py-3.5 px-5 font-mono text-sm">{dep.currentVersion}</td>
                  <td className="py-3.5 px-5">
                    {dep.vulnerabilities.length ? (
                      dep.vulnerabilities.map((v) => <div key={v.cve}>{v.cve}</div>)
                    ) : (
                      <span className="text-muted-foreground">No match</span>
                    )}
                  </td>
                  <td className="py-3.5 px-5">
                    {fixes.length > 0 && <strong>Update to {fixes.join(' and ')}</strong>}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {shown.length === 0 && <p className="p-8 text-center text-base text-muted-foreground">No packages match.</p>}
      </div>
    </section>
  );
}
