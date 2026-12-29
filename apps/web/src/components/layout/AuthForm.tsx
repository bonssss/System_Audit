'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { ErrorNote } from '@/components/layout/Status';
import { api, safeRedirect } from '@/lib/api';
import { field, fieldLabel, largeButton, pageTitle, primaryButton, textLink } from '@/lib/ui';
import { cn } from '@/lib/utils';
import { AuthLayout } from './AuthLayout';
import { PasswordField } from './PasswordField';

const TEXT = {
  login: {
    title: 'Welcome back',
    intro: 'Pick up where you left off.',
    pitch: 'Good to see you *again*',
    submit: 'Sign in',
    busy: 'Signing in...',
  },
  register: {
    title: 'Create your account',
    intro: 'Then paste a GitHub link and get your first report.',
    pitch: 'Ship with a *clear* head',
    submit: 'Create account',
    busy: 'Creating your account...',
  },
};

export function AuthForm({ mode }: { mode: 'login' | 'register' }) {
  const text = TEXT[mode];
  const isRegister = mode === 'register';
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [error, setError] = useState('');
  const [isBusy, setIsBusy] = useState(false);
  const [query, setQuery] = useState('');
  // Keeps ?redirect= when switching between the two forms
  useEffect(() => setQuery(window.location.search), []);

  const input = (key: keyof typeof form) => ({
    id: key,
    name: key,
    required: true,
    value: form[key],
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [key]: e.target.value }),
    className: field,
  });

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsBusy(true);
    setError('');
    try {
      const { email, password } = form;
      await api(`/api/auth/${mode}`, { json: isRegister ? form : { email, password } });
      // A full page load, so that everything picks up the new session
      window.location.href = safeRedirect(new URLSearchParams(window.location.search).get('redirect'));
    } catch (err: any) {
      setError(err.message);
      setIsBusy(false);
    }
  };

  return (
    <AuthLayout pitch={text.pitch}>
      <nav aria-label="Sign in or create an account" className="mb-8 grid grid-cols-2 p-1 rounded-xl bg-surface dark:bg-background">
        {(['login', 'register'] as const).map((page) => (
          <Link
            key={page}
            href={`/${page}${query}`}
            aria-current={page === mode ? 'page' : undefined}
            className={cn(
              'min-h-11 flex items-center justify-center rounded-lg text-[0.9375rem] font-semibold transition-colors',
              page === mode ? 'bg-background dark:bg-surface-hover text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'
            )}
          >
            {TEXT[page].submit}
          </Link>
        ))}
      </nav>
      <form onSubmit={submit} className="space-y-5">
        <div className="pb-2">
          <h1 className={pageTitle}>{text.title}</h1>
          <p className="mt-3 text-base text-muted-foreground">{text.intro}</p>
        </div>
        {error && <ErrorNote>{error}</ErrorNote>}
        {isRegister && (
          <div>
            <label htmlFor="name" className={fieldLabel}>
              Name
            </label>
            <input type="text" autoComplete="name" {...input('name')} />
          </div>
        )}
        <div>
          <label htmlFor="email" className={fieldLabel}>
            Email
          </label>
          <input type="email" autoComplete="email" {...input('email')} />
        </div>
        <PasswordField isNew={isRegister} label="Password" value={form.password} onChange={(password) => setForm({ ...form, password })} />
        {!isRegister && (
          <p>
            <Link href="/forgot-password" className={textLink}>
              Forgot your password?
            </Link>
          </p>
        )}
        <button type="submit" disabled={isBusy} className={cn(primaryButton, largeButton, 'w-full')}>
          {isBusy ? text.busy : text.submit}
        </button>
      </form>
    </AuthLayout>
  );
}
