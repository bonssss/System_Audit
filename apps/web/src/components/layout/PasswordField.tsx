'use client';

import React, { useState } from 'react';
import { Check, Eye, EyeOff } from 'lucide-react';
import { MIN_PASSWORD_LENGTH } from '@/lib/password-rules';
import { field, fieldLabel, iconButton } from '@/lib/ui';
import { cn } from '@/lib/utils';

interface PasswordFieldProps {
  label: string;
  /** Shows the length rule and lets password managers suggest a password */
  isNew?: boolean;
  value: string;
  onChange: (value: string) => void;
}

export function PasswordField({ label, isNew, value, onChange }: PasswordFieldProps) {
  const [isShown, setIsShown] = useState(false);
  const isLongEnough = value.length >= MIN_PASSWORD_LENGTH;

  return (
    <div>
      <label htmlFor="password" className={fieldLabel}>
        {label}
      </label>
      <div className="relative">
        <input
          id="password"
          name="password"
          type={isShown ? 'text' : 'password'}
          required
          autoComplete={isNew ? 'new-password' : 'current-password'}
          autoCapitalize="none"
          spellCheck={false}
          minLength={isNew ? MIN_PASSWORD_LENGTH : undefined}
          aria-describedby={isNew ? 'password-hint' : undefined}
          value={value}
          onChange={(e) => onChange(e.target.value)}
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
      {isNew && (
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
  );
}
