'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { primaryButton } from '@/lib/ui';
import { NewScanDialog } from './NewScanDialog';

interface ScanAgainButtonProps {
  project: { id: string; repositoryUrl: string | null };
  onError: (message: string) => void;
}

export function ScanAgainButton({ project, onError }: ScanAgainButtonProps) {
  const router = useRouter();
  const [isScanning, setIsScanning] = useState(false);
  const [isDialogOpen, setIsDialogOpen] = useState(false);

  const scanAgain = async () => {
    onError('');
    // Uploaded code isn't kept, so only repositories can be scanned again without a new file
    if (!project.repositoryUrl) {
      setIsDialogOpen(true);
      return;
    }
    setIsScanning(true);
    try {
      const { scanId } = await api('/api/scan', { json: { projectId: project.id, gitUrl: project.repositoryUrl } });
      router.push(`/scans/${scanId}`);
    } catch (err: any) {
      onError(`The scan didn't finish. ${err.message}`);
      setIsScanning(false);
    }
  };

  return (
    <>
      <button type="button" onClick={scanAgain} disabled={isScanning} className={primaryButton}>
        {isScanning ? 'Scanning...' : 'Scan again'}
      </button>
      <NewScanDialog isOpen={isDialogOpen} onClose={() => setIsDialogOpen(false)} projectId={project.id} />
    </>
  );
}
