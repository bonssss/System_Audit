'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { HeatField, HotSpot } from '@/components/heat/HeatField';
import { ErrorNote } from '@/components/layout/Status';
import { api, safeRedirect } from '@/lib/api';
import { field, pageTitle, primaryButton } from '@/lib/ui';
import { cn } from '@/lib/utils';
import { Brand } from './Brand';
import { ThemeToggle } from './ThemeToggle';

const SPOTS: HotSpot[] = [
  { title: '', place: '', x: 0.3, z: -0.1, heat: 1.1 },
  { title: '', place: '', x: -0.5, z: 0.5, heat: 0.75 },
  { title: '', place: '', x: 0.75, z: 0.8, heat: 0.6 },
];

const TEXT = {
  login: { title: 'Welcome back', submit: 'Sign in', busy: 'Signing in...' },
  register: { title: 'Create your account', submit: 'Create account', busy: 'Creating your account...' },
};

export function AuthForm({ mode }: { mode: 'login' | 'register' }) {
  const text = TEXT[mode];
  const isRegister = mode === 'register';
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [error, setError] = useState('');
  const [isBusy, setIsBusy] = useState(false);

  const input = (key: keyof typeof form) => ({
    id: key,
    name: key,
    required: true,
    value: form[key],
    onChange: (e: React.ChangeEvent<HTMLInputElement>) => setForm({ ...form, [key]: e.target.value }),
    className: field,
  });
  const label = 'block mb-1.5 text-sm font-semibold text-foreground';

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsBusy(true);
    setError('');
    try {
      const { name, ...credentials } = form;
      await api(`/api/auth/${mode}`, { json: isRegister ? form : credentials });
      // A full page load, so that everything picks up the new session
      window.location.href = safeRedirect(new URLSearchParams(window.location.search).get('redirect'));
    } catch (err: any) {
      setError(err.message);
      setIsBusy(false);
    }
  };

  return (
    <div className="flex-1 grid lg:grid-cols-2">
      <div className="relative min-h-52 bg-[#0f0818] text-white p-6 sm:p-10 flex flex-col gap-[6vh]">
        <HeatField spots={SPOTS} />
        <Link href="/" className="relative self-start">
          <Brand />
        </Link>
        <p className="relative hidden lg:block font-display text-[clamp(3rem,5.6vw,6rem)] leading-[0.88]">
          See where
          <br />
          your code
          <br />
          runs hot.
        </p>
      </div>
      <div className="relative px-4 sm:px-10 py-12 flex items-start lg:items-center justify-center">
        <div className="absolute top-2 right-2">
          <ThemeToggle />
        </div>
        <form onSubmit={submit} className="w-full max-w-sm space-y-5">
          <h1 className={cn(pageTitle, 'mb-8')}>{text.title}</h1>
          {error && <ErrorNote>{error}</ErrorNote>}
          {isRegister && (
            <div>
              <label htmlFor="name" className={label}>
                Name
              </label>
              <input type="text" autoComplete="name" {...input('name')} />
            </div>
          )}
          <div>
            <label htmlFor="email" className={label}>
              Email
            </label>
            <input type="email" autoComplete="email" {...input('email')} />
          </div>
          <div>
            <label htmlFor="password" className={label}>
              Password
            </label>
            <input
              type="password"
              autoComplete={isRegister ? 'new-password' : 'current-password'}
              minLength={isRegister ? 6 : undefined}
              aria-describedby={isRegister ? 'password-hint' : undefined}
              {...input('password')}
            />
            {isRegister && (
              <p id="password-hint" className="mt-1.5 text-sm text-muted-foreground">
                At least 6 characters
              </p>
            )}
          </div>
          <button type="submit" disabled={isBusy} className={cn(primaryButton, 'w-full')}>
            {isBusy ? text.busy : text.submit}
          </button>
          <p className="text-base text-muted-foreground">
            {isRegister ? 'Already have an account? ' : 'New here? '}
            <Link href={isRegister ? '/login' : '/register'} className="font-semibold text-foreground underline underline-offset-4">
              {isRegister ? 'Sign in' : 'Create an account'}
            </Link>
          </p>
        </form>
      </div>
    </div>
  );
}
