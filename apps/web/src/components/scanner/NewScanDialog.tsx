'use client';

import React, { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { FileArchive, X } from 'lucide-react';
import { ScanSweep } from '@/components/scanner/ScanSweep';
import { api } from '@/lib/api';
import { cn } from '@/lib/utils';
import { field, iconButton, primaryButton, secondaryButton } from '@/lib/ui';

// Depends on the host, see next.config.ts
const MAX_UPLOAD_MB = Number(process.env.MAX_UPLOAD_MB);

interface NewScanDialogProps {
  isOpen: boolean;
  onClose: () => void;
  /** Adds the scan to this project instead of creating a new one */
  projectId?: string;
}

export function NewScanDialog({ isOpen, onClose, projectId }: NewScanDialogProps) {
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const [gitUrl, setGitUrl] = useState('');
  const [file, setFile] = useState<File | null>(null);
  const [name, setName] = useState('');
  const [isDragging, setIsDragging] = useState(false);
  const [isScanning, setIsScanning] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (isOpen) dialog.current?.showModal();
    else dialog.current?.close();
  }, [isOpen]);

  const chooseFile = (chosen: File | undefined) => {
    if (!chosen) return;
    if (!/\.zip$/i.test(chosen.name)) {
      setError('Choose a .zip file.');
      return;
    }
    if (chosen.size > MAX_UPLOAD_MB * 1024 * 1024) {
      setError(`That file is over ${MAX_UPLOAD_MB} MB. Scan the project from its GitHub link instead.`);
      return;
    }
    setError('');
    setFile(chosen);
    setGitUrl('');
  };

  const startScan = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!file && !gitUrl.trim()) {
      setError('Paste a GitHub link or choose a .zip file.');
      return;
    }
    setIsScanning(true);
    try {
      let result;
      if (file) {
        const form = new FormData();
        if (projectId) form.append('projectId', projectId);
        form.append('projectName', name.trim() || file.name.replace(/\.zip$/i, ''));
        form.append('file', file);
        result = await api('/api/scan', { form });
      } else {
        result = await api('/api/scan', { json: { gitUrl: gitUrl.trim(), projectName: name.trim(), projectId } });
      }
      onClose();
      router.push(`/scans/${result.scanId}`);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setIsScanning(false);
    }
  };

  return (
    <dialog
      ref={dialog}
      aria-labelledby="new-scan-title"
      onCancel={(e) => {
        if (isScanning) e.preventDefault();
      }}
      onClose={onClose}
      className="m-auto w-[calc(100%-2rem)] max-w-lg p-0 rounded-3xl border border-border bg-background text-foreground shadow-2xl backdrop:bg-black/60"
    >
      <form onSubmit={startScan} className="p-5 sm:p-7 space-y-5">
        <div className="flex items-center justify-between gap-4">
          <h2 id="new-scan-title" className="font-display text-4xl leading-none">
            {projectId ? 'Scan this project again' : 'Scan a project'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            disabled={isScanning}
            aria-label="Close"
            className={cn(iconButton, '-mr-2')}
          >
            <X aria-hidden className="w-5 h-5" />
          </button>
        </div>

        {isScanning && <ScanSweep />}

        <div className={cn(isScanning && 'hidden')}>
          <label htmlFor="scan-url" className="block mb-1.5 text-sm font-semibold">
            Public GitHub link
          </label>
          <input
            id="scan-url"
            type="text"
            inputMode="url"
            autoComplete="off"
            value={gitUrl}
            onChange={(e) => {
              setGitUrl(e.target.value);
              setFile(null);
            }}
            placeholder="https://github.com/you/project"
            className={field}
          />
        </div>

        <label
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={() => setIsDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsDragging(false);
            chooseFile(e.dataTransfer.files[0]);
          }}
          className={cn(
            'min-h-32 p-5 flex flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed text-center cursor-pointer transition-colors focus-within:border-primary',
            isDragging || file ? 'border-primary bg-surface-hover' : 'border-border hover:border-muted-foreground',
            isScanning && 'hidden'
          )}
        >
          <FileArchive aria-hidden className="w-6 h-6 text-muted-foreground" />
          <span className="max-w-full text-base font-medium break-words">{file ? file.name : 'Or drop a .zip here, or click to choose'}</span>
          {!file && <span className="text-sm text-muted-foreground">Up to {MAX_UPLOAD_MB} MB</span>}
          <input
            type="file"
            accept=".zip"
            onChange={(e) => {
              chooseFile(e.target.files?.[0]);
              e.target.value = '';
            }}
            className="sr-only"
          />
        </label>

        {!projectId && !isScanning && (
          <div>
            <label htmlFor="scan-name" className="block mb-1.5 text-sm font-semibold">
              Name <span className="font-normal text-muted-foreground">(optional)</span>
            </label>
            <input id="scan-name" type="text" value={name} onChange={(e) => setName(e.target.value)} className={field} />
          </div>
        )}

        {error && (
          <p role="alert" className="text-base text-rose-700 dark:text-rose-400">
            {error}
          </p>
        )}

        <div className="flex flex-wrap items-center gap-2">
          <button type="submit" disabled={isScanning} className={primaryButton}>
            {isScanning ? 'Scanning...' : 'Start scan'}
          </button>
          <button type="button" onClick={onClose} disabled={isScanning} className={secondaryButton}>
            Cancel
          </button>
          {isScanning && (
            <span role="status" className="text-sm text-muted-foreground">
              Large projects take longer.
            </span>
          )}
        </div>
      </form>
    </dialog>
  );
}
