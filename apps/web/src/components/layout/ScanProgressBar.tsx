'use client';

import React, { useEffect, useState } from 'react';
import { ScanProgress } from '@ai-scanner/shared';
import { panel } from '@/lib/ui';

interface ScanProgressBarProps {
  scanId: string;
  onComplete?: () => void;
}

export function ScanProgressBar({ scanId, onComplete }: ScanProgressBarProps) {
  const [progress, setProgress] = useState<ScanProgress | null>(null);

  useEffect(() => {
    if (!scanId) return;

    const eventSource = new EventSource(`/api/scans/${scanId}/stream`);

    eventSource.onmessage = (event) => {
      try {
        const data: ScanProgress = JSON.parse(event.data);
        setProgress(data);

        if (data.percent >= 100) {
          setTimeout(() => {
            eventSource.close();
            if (onComplete) onComplete();
          }, 1200);
        }
      } catch {
        // ignore parse error
      }
    };

    eventSource.onerror = () => {
      eventSource.close();
    };

    return () => {
      eventSource.close();
    };
  }, [scanId, onComplete]);

  if (!progress) return null;

  return (
    <div role="status" className={`${panel} p-5 space-y-3`}>
      <div className="flex items-baseline justify-between gap-4 text-base text-foreground">
        <span className="font-semibold">{progress.stepName}</span>
        <strong>{progress.percent}%</strong>
      </div>
      <div className="h-2 rounded-full bg-secondary overflow-hidden">
        <div className="h-full rounded-full bg-primary transition-all duration-300" style={{ width: `${progress.percent}%` }} />
      </div>
    </div>
  );
}
