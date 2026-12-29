import React from 'react';

export function Loading({ label }: { label: string }) {
  return (
    <div role="status" className="flex-1 min-h-[50vh] flex flex-col items-center justify-center gap-4">
      <div aria-hidden className="h-10 flex items-end gap-1.5">
        {[40, 65, 100, 75, 50].map((height, i) => (
          <span key={height} className="w-2.5 rounded-full bg-brand animate-pulsebar" style={{ height: `${height}%`, animationDelay: `${i * 140}ms` }} />
        ))}
      </div>
      <p className="text-base text-muted-foreground">{label}</p>
    </div>
  );
}

export function ErrorNote({ children }: { children: React.ReactNode }) {
  return (
    <p role="alert" className="p-4 rounded-xl border border-rose-500/40 bg-rose-500/10 text-base text-foreground">
      {children}
    </p>
  );
}
