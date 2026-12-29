'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { LogOut } from 'lucide-react';
import { useAuth } from '@/lib/auth-context';
import { cn } from '@/lib/utils';
import { Brand } from './Brand';
import { ThemeToggle } from './ThemeToggle';

const LINKS = [
  { label: 'Projects', href: '/dashboard', also: ['/projects', '/scans'] },
  { label: 'Quick check', href: '/scanner', also: [] },
  { label: 'Checks', href: '/rules', also: [] },
  { label: 'Settings', href: '/settings', also: [] },
];

/** The top bar of the signed-in app. The home and sign-in pages have their own. */
export function AppNav() {
  const pathname = usePathname();
  const { user, isLoading, logout } = useAuth();
  if (['/', '/login', '/register'].includes(pathname)) return null;

  return (
    <header className="sticky top-0 z-30 bg-surface border-b border-border">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-2 flex flex-wrap items-center gap-x-6 gap-y-1">
        <Link href={user ? '/dashboard' : '/'} className="text-foreground">
          <Brand />
        </Link>
        {/* Moves to a row of its own on phones, so no menu button is needed */}
        <nav aria-label="Main" className="order-last sm:order-none basis-full sm:basis-auto flex-1 flex -mx-2 sm:mx-0">
          {LINKS.map(({ label, href, also }) => {
            const active = [href, ...also].some((prefix) => pathname.startsWith(prefix));
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'min-h-11 px-2.5 sm:px-3 flex items-center rounded-lg text-sm font-medium whitespace-nowrap transition-colors',
                  active ? 'text-foreground font-semibold bg-surface-hover' : 'text-muted-foreground hover:text-foreground'
                )}
              >
                {label}
              </Link>
            );
          })}
        </nav>
        <div className="ml-auto flex items-center">
          <ThemeToggle />
          {user ? (
            <button
              type="button"
              onClick={logout}
              aria-label="Sign out"
              title="Sign out"
              className="w-11 h-11 flex items-center justify-center rounded-lg text-muted-foreground hover:text-foreground hover:bg-surface-hover transition-colors"
            >
              <LogOut aria-hidden className="w-5 h-5" />
            </button>
          ) : (
            !isLoading && (
              <Link href="/login" className="min-h-11 px-3 flex items-center text-sm font-semibold text-foreground hover:underline">
                Sign in
              </Link>
            )
          )}
        </div>
      </div>
    </header>
  );
}
