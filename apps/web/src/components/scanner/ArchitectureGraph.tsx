'use client';

import React from 'react';
import { ArchitectureAnalysis } from '@ai-scanner/shared';
import { panel } from '@/lib/ui';
import { cn } from '@/lib/utils';

const SHOWN = 15;

export function ArchitectureGraph({ architecture }: { architecture: ArchitectureAnalysis }) {
  const { nodes, edges, circularDependencies, totalNodes, totalEdges } = architecture;
  const fileCount = totalNodes ?? nodes.length;
  const mostUsed = nodes.filter((n) => n.inDegree > 0).sort((a, b) => b.inDegree - a.inDegree).slice(0, SHOWN);
  const highest = mostUsed[0]?.inDegree ?? 1;

  return (
    <div className={cn(panel, 'p-5 sm:p-7 space-y-6')}>
      <p className="text-base text-muted-foreground">
        {fileCount.toLocaleString()} {fileCount === 1 ? 'file' : 'files'} and {(totalEdges ?? edges.length).toLocaleString()}{' '}
        {(totalEdges ?? edges.length) === 1 ? 'import' : 'imports'} between them.{' '}
        {circularDependencies.length === 0
          ? 'No files import each other in a circle.'
          : `${circularDependencies.length} circle${circularDependencies.length === 1 ? '' : 's'} of files importing each other. They are listed under Findings.`}
      </p>
      {mostUsed.length > 0 && (
        <div>
          <h4 className="mb-1 text-base font-bold text-foreground">Most used files</h4>
          <p className="mb-4 text-base text-muted-foreground">A mistake in one of these affects the most other files.</p>
          <ul className="space-y-3">
            {mostUsed.map((node) => (
              <li key={node.id}>
                <div className="mb-1 flex justify-between gap-4 text-sm">
                  <span className="min-w-0 font-mono text-foreground break-all">{node.id}</span>
                  <span className="flex-none text-muted-foreground">
                    used by {node.inDegree} file{node.inDegree === 1 ? '' : 's'}
                  </span>
                </div>
                <div className="h-1.5 rounded-full bg-secondary overflow-hidden">
                  <div className="h-full rounded-full bg-primary" style={{ width: `${(node.inDegree / highest) * 100}%` }} />
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
