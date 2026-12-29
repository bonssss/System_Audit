'use client';

import React, { useState } from 'react';
import { ErrorNote } from '@/components/layout/Status';
import { api } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import { MIN_PASSWORD_LENGTH } from '@/lib/password-rules';
import { dangerButton, field, panel, primaryButton, secondaryButton } from '@/lib/ui';
import { cn } from '@/lib/utils';

function PasswordInput({ id, label, isNew, value, onChange }: { id: string; label: string; isNew?: boolean; value: string; onChange: (value: string) => void }) {
  return (
    <div>
      <label htmlFor={id} className="block mb-1.5 text-sm font-semibold text-foreground">
        {label}
      </label>
      <input
        id={id}
        type="password"
        required
        autoComplete={isNew ? 'new-password' : 'current-password'}
        minLength={isNew ? MIN_PASSWORD_LENGTH : undefined}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={field}
      />
    </div>
  );
}

/** Tells password managers which account the form is for */
function AccountHint() {
  const { user } = useAuth();
  return <input type="text" autoComplete="username" value={user?.email ?? ''} readOnly hidden />;
}

export function ChangePasswordForm() {
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [error, setError] = useState('');
  const [isBusy, setIsBusy] = useState(false);
  const [isDone, setIsDone] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsBusy(true);
    setError('');
    setIsDone(false);
    try {
      await api('/api/auth/password', { json: { currentPassword, newPassword } });
      setCurrentPassword('');
      setNewPassword('');
      setIsDone(true);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className={cn(panel, 'p-5 space-y-4')}>
      <h3 className="text-lg font-semibold text-foreground">Change password</h3>
      <AccountHint />
      {error && <ErrorNote>{error}</ErrorNote>}
      <div className="grid sm:grid-cols-2 gap-4">
        <PasswordInput id="current-password" label="Current password" value={currentPassword} onChange={setCurrentPassword} />
        <PasswordInput id="new-password" label={`New password (at least ${MIN_PASSWORD_LENGTH} characters)`} isNew value={newPassword} onChange={setNewPassword} />
      </div>
      <div className="flex flex-wrap items-center gap-4">
        <button type="submit" disabled={isBusy} className={primaryButton}>
          {isBusy ? 'Changing...' : 'Change password'}
        </button>
        <p role="status" className="text-base text-muted-foreground">
          {isDone ? 'Password changed. Your other devices have been signed out.' : ''}
        </p>
      </div>
    </form>
  );
}

export function DeleteAccountForm() {
  const [isOpen, setIsOpen] = useState(false);
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [isBusy, setIsBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsBusy(true);
    setError('');
    try {
      await api('/api/auth/me', { method: 'DELETE', json: { password } });
      window.location.href = '/';
    } catch (err: any) {
      setError(err.message);
      setIsBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className={cn(panel, 'p-5 space-y-4')}>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex-1 basis-64">
          <h3 className="text-lg font-semibold text-foreground">Delete account</h3>
          <p className="text-base text-muted-foreground">Removes your account, projects and scans. This can&apos;t be undone.</p>
        </div>
        {!isOpen && (
          <button type="button" onClick={() => setIsOpen(true)} className={secondaryButton}>
            Delete account
          </button>
        )}
      </div>
      {isOpen && (
        <>
          <AccountHint />
          {error && <ErrorNote>{error}</ErrorNote>}
          <div className="max-w-md">
            <PasswordInput id="delete-password" label="Enter your password to confirm" value={password} onChange={setPassword} />
          </div>
          <div className="flex flex-wrap gap-2">
            <button type="submit" disabled={isBusy} className={dangerButton}>
              {isBusy ? 'Deleting...' : 'Delete everything'}
            </button>
            <button type="button" onClick={() => setIsOpen(false)} className={secondaryButton}>
              Cancel
            </button>
          </div>
        </>
      )}
    </form>
  );
}
