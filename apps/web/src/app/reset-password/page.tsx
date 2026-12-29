'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { AuthLayout } from '@/components/layout/AuthLayout';
import { PasswordField } from '@/components/layout/PasswordField';
import { ErrorNote } from '@/components/layout/Status';
import { api } from '@/lib/api';
import { largeButton, pageTitle, primaryButton, textLink } from '@/lib/ui';
import { cn } from '@/lib/utils';

/** Opened from the emailed link, which has the code after the # */
export default function ResetPasswordPage() {
  // null until the address has been read
  const [token, setToken] = useState<string | null>(null);
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [isBusy, setIsBusy] = useState(false);

  useEffect(() => {
    const code = window.location.hash.slice(1);
    setToken((current) => current || code);
    // Keeps the code out of the browser history and shared screens
    if (code) window.history.replaceState(null, '', window.location.pathname);
  }, []);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsBusy(true);
    setError('');
    try {
      await api('/api/auth/reset-password', { json: { token, password } });
      // A full page load, so that everything picks up the new session
      window.location.href = '/dashboard';
    } catch (err: any) {
      setError(err.message);
      setIsBusy(false);
    }
  };

  return (
    <AuthLayout pitch="A *fresh* start">
      {token === '' ? (
        <div className="space-y-4">
          <h1 className={pageTitle}>This link isn&apos;t complete</h1>
          <p className="text-base text-muted-foreground">Open the link from the email again, or ask for a new one.</p>
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-5">
          <div className="pb-2">
            <h1 className={pageTitle}>Choose a new password</h1>
            <p className="mt-3 text-base text-muted-foreground">Your other devices will be signed out.</p>
          </div>
          {error && <ErrorNote>{error}</ErrorNote>}
          <PasswordField isNew label="New password" value={password} onChange={setPassword} />
          <button type="submit" disabled={isBusy || !token} className={cn(primaryButton, largeButton, 'w-full')}>
            {isBusy ? 'Saving...' : 'Save and sign in'}
          </button>
        </form>
      )}
      <p className="mt-4">
        <Link href="/forgot-password" className={textLink}>
          Ask for a new link
        </Link>
      </p>
    </AuthLayout>
  );
}
