'use client';

import React from 'react';
import Link from 'next/link';
import { useAuth } from '@/lib/auth-context';
import { Brand } from '@/components/layout/Brand';
import { ThemeToggle } from '@/components/layout/ThemeToggle';
import { primaryButton, skyButton } from '@/lib/ui';
import { cn } from '@/lib/utils';

const LINKS = [
  { label: 'Example', href: '#example' },
  { label: 'What it checks', href: '/rules' },
  { label: 'Questions', href: '#questions' },
];
const navLink = 'min-h-11 px-3.5 max-[360px]:px-1 flex items-center rounded-xl text-base font-medium text-muted-foreground hover:text-foreground whitespace-nowrap transition-colors';
// The small curves that join the bar to the edge of the page
const curve = 'absolute top-3 w-5 h-5';

export function LandingNav() {
  const { user, isLoading } = useAuth();
  return (
    <>
      {/* Keeps the edge of the page above the sky while it scrolls, for the bar to hang from */}
      <div aria-hidden className="fixed top-0 inset-x-0 z-40 h-3 bg-background" />
      <header className="fixed top-0 left-1/2 -translate-x-1/2 z-40 bg-background rounded-b-3xl">
        <span aria-hidden className={cn(curve, 'right-full bg-[radial-gradient(circle_at_0_100%,transparent_19.5px,var(--background)_20px)]')} />
        <span aria-hidden className={cn(curve, 'left-full bg-[radial-gradient(circle_at_100%_100%,transparent_19.5px,var(--background)_20px)]')} />
        <nav aria-label="Main" className="flex items-center gap-1 p-2 pl-3">
          <Link href="/" aria-label="System Audit home" className="mr-1 md:mr-5">
            <Brand nameClassName="max-[420px]:hidden" />
          </Link>
          {LINKS.map(({ label, href }) => (
            <Link key={href} href={href} className={cn(navLink, 'hidden md:flex')}>
              {label}
            </Link>
          ))}
          {!isLoading && !user && (
            <Link href="/login" className={navLink}>
              Sign in
            </Link>
          )}
          <ThemeToggle />
          <StartLink />
        </nav>
      </header>
    </>
  );
}

export function StartLink({ className, onSky = false }: { className?: string; onSky?: boolean }) {
  const { user } = useAuth();
  return (
    <Link href={user ? '/dashboard' : '/register'} className={cn(onSky ? skyButton : primaryButton, className)}>
      {user ? 'Your projects' : 'Scan a project'}
    </Link>
  );
}
