'use client';

import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown } from 'lucide-react';

const FORMATS = [
  { id: 'HTML', label: 'HTML report' },
  { id: 'PDF', label: 'Printable report' },
  { id: 'CSV', label: 'CSV spreadsheet' },
  { id: 'JSON', label: 'JSON data' },
];

export function ExportMenu({ scanId }: { scanId: string }) {
  const [isOpen, setIsOpen] = useState(false);
  const menu = useRef<HTMLDivElement>(null);

  // Not every browser focuses a clicked button, so onBlur alone would leave the menu open
  useEffect(() => {
    if (!isOpen) return;
    const closeOutside = (e: PointerEvent) => {
      if (!menu.current?.contains(e.target as Node)) setIsOpen(false);
    };
    document.addEventListener('pointerdown', closeOutside);
    return () => document.removeEventListener('pointerdown', closeOutside);
  }, [isOpen]);

  return (
    <div
      ref={menu}
      className="relative"
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setIsOpen(false);
      }}
      onKeyDown={(e) => {
        if (e.key === 'Escape') setIsOpen(false);
      }}
    >
      <button
        type="button"
        aria-expanded={isOpen}
        onClick={() => setIsOpen(!isOpen)}
        className="min-h-11 px-4 flex items-center gap-2 rounded-lg border border-border bg-surface text-sm font-semibold text-foreground hover:bg-surface-hover transition-colors"
      >
        Export
        <ChevronDown aria-hidden className="w-4 h-4" />
      </button>
      {isOpen && (
        <div className="absolute left-0 top-full mt-2 z-10 w-52 p-1.5 rounded-xl border border-border bg-surface shadow-xl">
          {FORMATS.map((format) => (
            <a
              key={format.id}
              href={`/api/reports/${scanId}/download?format=${format.id}`}
              target="_blank"
              rel="noreferrer"
              onClick={() => setIsOpen(false)}
              className="flex items-center min-h-11 px-3 rounded-lg text-sm text-foreground hover:bg-surface-hover"
            >
              {format.label}
            </a>
          ))}
        </div>
      )}
    </div>
  );
}
