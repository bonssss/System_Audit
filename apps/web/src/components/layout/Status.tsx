import React from 'react';

export function Loading({ label }: { label: string }) {
  return (
    <div role="status" className="flex-1 min-h-[50vh] flex flex-col items-center justify-center gap-4">
      <div className="w-9 h-9 border-4 border-primary border-t-transparent rounded-full animate-spin" />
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
