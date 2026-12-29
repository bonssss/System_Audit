'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { AuthLayout } from '@/components/layout/AuthLayout';
import { ErrorNote } from '@/components/layout/Status';
import { api } from '@/lib/api';
import { field, fieldLabel, largeButton, pageTitle, primaryButton, textLink } from '@/lib/ui';
import { cn } from '@/lib/utils';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [sentTo, setSentTo] = useState('');
  const [error, setError] = useState('');
  const [isBusy, setIsBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsBusy(true);
    setError('');
    try {
      await api('/api/auth/forgot-password', { json: { email } });
      setSentTo(email);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <AuthLayout pitch="It happens to *everyone*">
      {sentTo ? (
        <div role="status" className="space-y-4">
          <h1 className={pageTitle}>Check your email</h1>
          <p className="text-base text-muted-foreground break-words">
            If <strong className="text-foreground">{sentTo}</strong> has an account, a link to choose a new password is on its way. It works for an hour.
          </p>
          <p className="text-base text-muted-foreground">Nothing after a few minutes? Look in your spam folder, and check that the address is right.</p>
          <button type="button" onClick={() => setSentTo('')} className={textLink}>
            Try again
          </button>
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-5">
          <div className="pb-2">
            <h1 className={pageTitle}>Forgot your password?</h1>
            <p className="mt-3 text-base text-muted-foreground">Enter your email address and we&apos;ll send you a link to choose a new one.</p>
          </div>
          {error && <ErrorNote>{error}</ErrorNote>}
          <div>
            <label htmlFor="email" className={fieldLabel}>
              Email
            </label>
            <input id="email" name="email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} className={field} />
          </div>
          <button type="submit" disabled={isBusy} className={cn(primaryButton, largeButton, 'w-full')}>
            {isBusy ? 'Sending...' : 'Send the link'}
          </button>
        </form>
      )}
      <p className="mt-4">
        <Link href="/login" className={textLink}>
          Back to sign in
        </Link>
      </p>
    </AuthLayout>
  );
}
