'use client';

import React from 'react';
import { Laptop, Moon, Sun } from 'lucide-react';
import { ChangePasswordForm, DeleteAccountForm } from '@/components/layout/AccountForms';
import { SkyHeader } from '@/components/layout/SkyHeader';
import { useAuth } from '@/lib/auth-context';
import { useTheme } from '@/lib/theme-context';
import { page, panel, secondaryButton } from '@/lib/ui';
import { cn } from '@/lib/utils';

const THEMES = [
  { id: 'system', label: 'Same as device', icon: Laptop },
  { id: 'light', label: 'Light', icon: Sun },
  { id: 'dark', label: 'Dark', icon: Moon },
] as const;

export default function SettingsPage() {
  const { theme, setTheme } = useTheme();
  const { user, logout } = useAuth();

  return (
    <div className={cn(page, 'space-y-10')}>
      <SkyHeader title="Settings" />

      <fieldset>
        <legend className="mb-3 font-display text-3xl text-foreground">Appearance</legend>
        <div className="grid sm:grid-cols-3 gap-3">
          {THEMES.map(({ id, label, icon: Icon }) => (
            <label
              key={id}
              className={cn(
                panel,
                'min-h-14 px-4 rounded-xl flex items-center gap-3 text-base font-medium text-foreground cursor-pointer transition-colors has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-[var(--ring)]',
                theme === id ? 'border-brand ring-1 ring-brand' : 'hover:bg-surface-hover'
              )}
            >
              <input type="radio" name="theme" checked={theme === id} onChange={() => setTheme(id)} className="sr-only" />
              <Icon aria-hidden className="w-5 h-5" />
              {label}
            </label>
          ))}
        </div>
      </fieldset>

      {user && (
        <section className="space-y-3">
          <h2 className="mb-3 font-display text-3xl leading-tight text-foreground">Account</h2>
          <div className={cn(panel, 'p-5 flex flex-wrap items-center justify-between gap-4')}>
            <div className="min-w-0">
              <p className="text-base font-semibold text-foreground break-words">{user.name}</p>
              <p className="text-base text-muted-foreground break-all">{user.email}</p>
              {user.role === 'ADMIN' && <p className="text-base text-muted-foreground">Administrator</p>}
            </div>
            <button type="button" onClick={logout} className={secondaryButton}>
              Sign out
            </button>
          </div>
          <ChangePasswordForm />
          <DeleteAccountForm />
        </section>
      )}
    </div>
  );
}
