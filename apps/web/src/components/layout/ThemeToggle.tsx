'use client';

import React from 'react';
import { Moon, Sun } from 'lucide-react';
import { useTheme } from '@/lib/theme-context';

export function ThemeToggle({ className = 'text-muted-foreground hover:text-foreground hover:bg-surface-hover' }) {
  const { resolvedTheme, toggleTheme } = useTheme();
  const Icon = resolvedTheme === 'dark' ? Sun : Moon;
  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={resolvedTheme === 'dark' ? 'Use light mode' : 'Use dark mode'}
      className={`w-11 h-11 flex-none flex items-center justify-center rounded-full transition-colors ${className}`}
    >
      <Icon aria-hidden className="w-5 h-5" />
    </button>
  );
}
