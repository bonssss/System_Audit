'use client';

import React from 'react';
import Link from 'next/link';
import { useAuth } from '@/lib/auth-context';
import { cn } from '@/lib/utils';

const base = 'inline-flex items-center justify-center rounded-lg font-semibold transition-[background-color,transform] active:scale-[0.98]';
const hot = `${base} bg-[#ffd447] text-[#160b22] hover:bg-[#ffe78f]`;

export function LandingNavActions() {
  const { user, isLoading } = useAuth();
  if (isLoading) return null;
  return user ? (
    <Link href="/dashboard" className={cn(hot, 'min-h-11 px-4 text-sm')}>
      Your projects
    </Link>
  ) : (
    <Link href="/login" className="min-h-11 px-3 flex items-center text-sm font-semibold hover:underline underline-offset-4">
      Sign in
    </Link>
  );
}

export function LandingStartLink({ onHot = false }: { onHot?: boolean }) {
  const { user } = useAuth();
  return (
    <Link
      href={user ? '/dashboard' : '/register'}
      className={cn(
        onHot ? `${base} bg-[#160b22] text-white hover:bg-[#3a1d5c] focus-visible:outline-[#160b22]` : hot,
        'min-h-14 px-7 text-lg'
      )}
    >
      Scan a project
    </Link>
  );
}
