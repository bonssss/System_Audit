import React from 'react';

export function Brand() {
  return (
    <span className="flex items-center gap-2.5 text-base font-bold tracking-tight whitespace-nowrap">
      <svg aria-hidden viewBox="0 0 32 32" className="w-8 h-8 flex-none">
        <rect width="32" height="32" rx="7" fill="#160b22" />
        <rect x="6" y="18" width="4" height="8" fill="#7d5cc4" />
        <rect x="11.3" y="13" width="4" height="13" fill="#d22f7a" />
        <rect x="16.6" y="6" width="4" height="20" fill="#ffd447" />
        <rect x="21.9" y="11" width="4" height="15" fill="#ff5a26" />
      </svg>
      System Audit
    </span>
  );
}
