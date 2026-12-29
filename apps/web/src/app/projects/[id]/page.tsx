'use client';

import React, { use, useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ChevronRight } from 'lucide-react';
import { ErrorNote, Loading } from '@/components/layout/Status';
import { GradeTile } from '@/components/scanner/GradeTile';
import { ScanAgainButton } from '@/components/scanner/ScanAgainButton';
import { api } from '@/lib/api';
import { page, pageTitle, panel, secondaryButton } from '@/lib/ui';
import { cn } from '@/lib/utils';

const STATUS: Record<string, string> = { FAILED: 'Failed', RUNNING: 'In progress', PENDING: 'Waiting to start' };

export default function ProjectDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const router = useRouter();
  const [project, setProject] = useState<any>(null);
  const [loadError, setLoadError] = useState('');
  const [actionError, setActionError] = useState('');
  const [isConfirming, setIsConfirming] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    api(`/api/projects/${id}`).then(setProject, (err) => setLoadError(err.message));
  }, [id]);

  const deleteProject = async () => {
    setIsDeleting(true);
    setActionError('');
    try {
      await api(`/api/projects/${id}`, { method: 'DELETE' });
      router.push('/dashboard');
    } catch (err: any) {
      setActionError(`The project wasn't deleted. ${err.message}`);
      setIsDeleting(false);
    }
  };

  if (loadError) {
    return (
      <div className={cn(page, 'space-y-4')}>
        <ErrorNote>This project can&apos;t be shown. {loadError}</ErrorNote>
        <Link href="/dashboard" className={secondaryButton}>
          See all projects
        </Link>
      </div>
    );
  }
  if (!project) return <Loading label="Loading the project..." />;

  return (
    <div className={cn(page, 'space-y-8')}>
      <div className="flex flex-wrap items-end justify-between gap-5">
        <div className="flex-1 basis-80 min-w-0">
          <p className="mb-2 text-base text-muted-foreground break-all">{project.repositoryUrl || 'Uploaded code'}</p>
          <h1 className={cn(pageTitle, 'break-words')}>{project.name}</h1>
        </div>
        <ScanAgainButton project={project} onError={setActionError} />
      </div>

      {actionError && <ErrorNote>{actionError}</ErrorNote>}

      <section className="space-y-3">
        <h2 className="font-display text-3xl leading-tight text-foreground">Scans</h2>
        {project.scans.length === 0 ? (
          <p className={cn(panel, 'p-8 text-base text-muted-foreground')}>No scans yet.</p>
        ) : (
          <ul className={cn(panel, 'overflow-hidden divide-y divide-border')}>
            {project.scans.map((scan: any) => {
              // Unfinished scans still carry the database default scores of 100
              const isCompleted = scan.status === 'COMPLETED';
              return (
                <li key={scan.id}>
                  <Link href={`/scans/${scan.id}`} className="p-4 sm:p-5 flex items-center gap-4 sm:gap-5 hover:bg-surface-hover transition-colors">
                    <GradeTile grade={isCompleted ? scan.grade : null} />
                    <span className="flex-1 min-w-0 grid sm:grid-cols-[1fr_1fr] items-center gap-x-6 gap-y-1">
                      <span>
                        <span className="block text-base font-semibold text-foreground">
                          {new Date(scan.createdAt).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })}
                        </span>
                        <span className="block text-base text-muted-foreground">
                          {isCompleted
                            ? `${scan._count.issues} finding${scan._count.issues === 1 ? '' : 's'}`
                            : STATUS[scan.status] ?? scan.status}
                        </span>
                      </span>
                      {isCompleted && (
                        <span className="flex items-center gap-3 text-base text-foreground">
                          <span aria-hidden className="flex-1 h-2 rounded-full bg-secondary overflow-hidden">
                            <span className="block h-full rounded-full bg-brand" style={{ width: `${scan.overallScore}%` }} />
                          </span>
                          <span className="w-8 text-right font-semibold">
                            {scan.overallScore}
                            <span className="sr-only"> out of 100</span>
                          </span>
                        </span>
                      )}
                    </span>
                    <ChevronRight aria-hidden className="w-5 h-5 flex-none text-muted-foreground" />
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="pt-6 border-t border-border">
        {isConfirming ? (
          <div role="group" aria-label="Confirm deletion" className="flex flex-wrap items-center gap-3">
            <p className="basis-full text-base text-foreground">
              Delete {project.name} and all its scans? This can&apos;t be undone.
            </p>
            <button
              type="button"
              onClick={deleteProject}
              disabled={isDeleting}
              className="min-h-11 px-5 rounded-full bg-rose-700 text-white text-sm font-semibold hover:bg-rose-800 disabled:opacity-50 transition-colors"
            >
              {isDeleting ? 'Deleting...' : 'Delete project'}
            </button>
            <button type="button" autoFocus onClick={() => setIsConfirming(false)} disabled={isDeleting} className={secondaryButton}>
              Keep it
            </button>
          </div>
        ) : (
          <button type="button" onClick={() => setIsConfirming(true)} className={cn(secondaryButton, 'text-rose-700 dark:text-rose-400')}>
            Delete project
          </button>
        )}
      </section>
    </div>
  );
}
