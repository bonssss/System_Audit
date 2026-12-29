'use client';

import React from 'react';
import Link from 'next/link';
import { useAuth } from '@/lib/auth-context';

const white =
  'inline-flex items-center justify-center rounded-lg bg-white text-[#1a36c4] font-semibold hover:bg-white/90 focus-visible:outline-white transition-colors';

export function LandingNavActions() {
  const { user, isLoading } = useAuth();
  if (isLoading) return null;
  return user ? (
    <Link href="/dashboard" className={`${white} min-h-11 px-4 text-sm`}>
      Your projects
    </Link>
  ) : (
    <Link href="/login" className="min-h-11 px-3 flex items-center text-sm font-semibold hover:underline focus-visible:outline-white">
      Sign in
    </Link>
  );
}

export function LandingStartLink() {
  const { user } = useAuth();
  return (
    <Link href={user ? '/dashboard' : '/register'} className={`${white} min-h-12 px-6 text-base`}>
      Scan a project
    </Link>
  );
}
