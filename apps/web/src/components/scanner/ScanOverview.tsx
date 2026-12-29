'use client';

import React from 'react';
import { ArchitectureAnalysis, LanguageStat, ProjectMetrics, Scores } from '@ai-scanner/shared';
import { panel, secondaryButton } from '@/lib/ui';
import { cn } from '@/lib/utils';
import { ArchitectureGraph } from './ArchitectureGraph';

interface ScanOverviewProps {
  scores: Scores;
  hasCritical: boolean;
  statistics: Pick<ProjectMetrics, 'totalFiles' | 'codeLines' | 'functionsCount' | 'duplicatePercentage'> | null;
  languages: LanguageStat[];
  architecture: ArchitectureAnalysis | null;
}

export function ScanOverview({ scores, hasCritical, statistics, languages, architecture }: ScanOverviewProps) {
  const areas = [
    { name: 'Security', value: scores.security },
    { name: 'Code quality', value: scores.quality },
    { name: 'Performance', value: scores.performance },
    { name: 'Architecture', value: scores.architecture },
    { name: 'Maintainability', value: scores.maintainability },
    { name: 'Documentation', value: scores.documentation },
    { name: 'Tests', value: scores.testing },
  ].sort((a, b) => a.value - b.value);

  const facts = [
    ...(statistics
      ? [
          ['Files', statistics.totalFiles.toLocaleString()],
          ['Lines of code', statistics.codeLines.toLocaleString()],
          ['Functions', statistics.functionsCount.toLocaleString()],
          ['Repeated code', `${statistics.duplicatePercentage}%`],
        ]
      : []),
    ...(languages.length
      ? [['Languages', languages.slice(0, 4).map((l) => `${l.language} ${Math.round(l.percentage)}%`).join(', ')]]
      : []),
  ];

  return (
    <div className="space-y-6">
      <section className={cn(panel, 'p-5 sm:p-7 grid md:grid-cols-[2fr_3fr] gap-8 md:gap-14')}>
        <div className="min-w-0">
          <h3 className="mb-3 font-display text-3xl leading-tight text-foreground">
            Grade {scores.grade}, {scores.overall} out of 100
          </h3>
          <p className="mb-6 text-base text-muted-foreground">
            {areas[0].value < 100 && `${areas[0].name} has the lowest score. `}
            {hasCritical && 'A critical finding limits the grade to C. '}
            Marking findings as fixed doesn&apos;t change this score. Scan again to update it.
          </p>
          <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-5 gap-y-2 text-base">
            {facts.map(([name, value]) => (
              <React.Fragment key={name}>
                <dt className="text-muted-foreground">{name}</dt>
                <dd className="text-foreground">{value}</dd>
              </React.Fragment>
            ))}
          </dl>
        </div>
        <div className="min-w-0 space-y-3.5">
          {areas.map(({ name, value }) => (
            <div key={name}>
              <div className="mb-1 flex justify-between text-base text-foreground">
                <span>{name}</span>
                <strong>{value}</strong>
              </div>
              <div className="h-2 rounded-full bg-secondary overflow-hidden">
                <div
                  className={`h-full rounded-full ${value < 40 ? 'bg-[#e5342b]' : value < 70 ? 'bg-[#ff9330]' : 'bg-brand'}`}
                  style={{ width: `${value}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      </section>

      {architecture && (
        <details>
          <summary className={cn(secondaryButton, 'cursor-pointer list-none')}>
            How the files import each other
          </summary>
          <div className="mt-4">
            <ArchitectureGraph architecture={architecture} />
          </div>
        </details>
      )}
    </div>
  );
}
