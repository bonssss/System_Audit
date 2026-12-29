'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Check, Eye, EyeOff } from 'lucide-react';
import { Words } from '@/components/landing/Appear';
import { ProblemsCard, ScoreCard } from '@/components/landing/SampleCards';
import { ErrorNote } from '@/components/layout/Status';
import { api, safeRedirect } from '@/lib/api';
import { MIN_PASSWORD_LENGTH } from '@/lib/password-rules';
import { field, iconButton, largeButton, pageTitle, primaryButton } from '@/lib/ui';
import { usePointerDrift } from '@/lib/use-pointer-drift';
import { cn } from '@/lib/utils';
import { Brand } from './Brand';
import { ThemeToggle } from './ThemeToggle';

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
const bank = 'absolute left-1/2 max-w-none pointer-events-none select-none dark:opacity-30';

export function AuthForm({ mode }: { mode: 'login' | 'register' }) {
  const text = TEXT[mode];
  const isRegister = mode === 'register';
  const [form, setForm] = useState({ name: '', email: '', password: '' });
  const [error, setError] = useState('');
  const [isBusy, setIsBusy] = useState(false);
  const [isShown, setIsShown] = useState(false);
  const [query, setQuery] = useState('');
  const sky = useRef<HTMLDivElement>(null);
  usePointerDrift(sky);
  // Keeps ?redirect= when switching between the two forms
  useEffect(() => setQuery(window.location.search), []);
  const isLongEnough = form.password.length >= MIN_PASSWORD_LENGTH;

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
    <div
      ref={sky}
      className="relative flex-1 m-3 min-h-[calc(100svh_-_1.5rem)] rounded-[2rem] sky overflow-hidden flex flex-col [--x:0] [--y:0]"
    >
      <img
        src="/sky/cloud.webp"
        alt=""
        className="absolute max-lg:hidden top-[9%] -right-[5%] w-[22vw] opacity-80 dark:opacity-30 [translate:calc(var(--x)*-22px)_calc(var(--y)*-10px)]"
      />
      {/* Starts below the headline at every window size, because white on white can't be read */}
      <div className="absolute inset-x-0 bottom-0 top-[max(46%,25rem)]">
        <img src="/sky/clouds.webp" alt="" className={cn(bank, 'w-[114%] h-full -ml-[57%] object-cover object-top [translate:calc(var(--x)*-12px)_0]')} />
      </div>

      <header className="relative p-4 sm:p-7 flex items-center justify-between text-white">
        <Link href="/">
          <Brand />
        </Link>
        <ThemeToggle className="text-white hover:text-white hover:bg-white/20" />
      </header>

      <div className="relative flex-1 w-full max-w-6xl mx-auto px-3 sm:px-8 pb-10 grid lg:grid-cols-[1fr_27rem] items-center gap-12">
        <div className="self-start max-lg:hidden pt-[6vh] text-white">
          <p className="drop-now font-display text-[clamp(4rem,6.2vw,6rem)] leading-[0.95]">
            <Words text={text.pitch} />
          </p>
          {/* Decoration: the same example cards as on the home page */}
          <div aria-hidden className="relative h-80 mt-[8vh]">
            <div className="absolute left-0 top-6 [translate:calc(var(--x)*12px)_calc(var(--y)*8px)]">
              <ProblemsCard className="w-72 -rotate-[8deg] animate-rise [animation-duration:1s] [animation-delay:500ms]" />
            </div>
            <div className="absolute left-56 top-0 [translate:calc(var(--x)*24px)_calc(var(--y)*16px)]">
              <ScoreCard className="w-72 rotate-[5deg] bg-white animate-rise [animation-duration:1s] [animation-delay:350ms]" />
            </div>
          </div>
        </div>

        <div className="w-full max-w-md mx-auto p-5 sm:p-9 rounded-[2rem] bg-background dark:bg-surface text-foreground shadow-[0_30px_80px_-20px_rgb(10_40_90/0.5)] animate-rise [animation-duration:0.8s]">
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
              <div className="relative">
                <input
                  type={isShown ? 'text' : 'password'}
                  autoComplete={isRegister ? 'new-password' : 'current-password'}
                  autoCapitalize="none"
                  spellCheck={false}
                  minLength={isRegister ? MIN_PASSWORD_LENGTH : undefined}
                  aria-describedby={isRegister ? 'password-hint' : undefined}
                  {...input('password')}
                  className={cn(field, 'pr-14')}
                />
                <button
                  type="button"
                  onClick={() => setIsShown(!isShown)}
                  aria-label={isShown ? 'Hide password' : 'Show password'}
                  className={cn(iconButton, 'absolute right-0 inset-y-0 hover:bg-transparent')}
                >
                  {isShown ? <EyeOff aria-hidden className="w-5 h-5" /> : <Eye aria-hidden className="w-5 h-5" />}
                </button>
              </div>
              {isRegister && (
                <p id="password-hint" className="mt-2 flex items-center gap-2 text-sm text-muted-foreground">
                  <span
                    aria-hidden
                    className={cn(
                      'w-5 h-5 flex items-center justify-center rounded-full transition-colors',
                      isLongEnough ? 'bg-emerald-600 text-white' : 'bg-secondary text-transparent'
                    )}
                  >
                    <Check className="w-3.5 h-3.5" strokeWidth={3} />
                  </span>
                  At least {MIN_PASSWORD_LENGTH} characters
                </p>
              )}
            </div>
            <button type="submit" disabled={isBusy} className={cn(primaryButton, largeButton, 'w-full')}>
              {isBusy ? text.busy : text.submit}
            </button>
          </form>
        </div>
      </div>

      <img
        src="/sky/clouds.webp"
        alt=""
        className={cn(bank, 'top-[calc(100%_-_7rem)] w-[max(150%,1700px)] -ml-[max(75%,850px)] -scale-x-100 [translate:calc(var(--x)*26px)_0]')}
      />
    </div>
  );
}
