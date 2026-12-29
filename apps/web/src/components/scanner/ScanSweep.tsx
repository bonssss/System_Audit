import React from 'react';

const LINES = [62, 88, 40, 74, 55, 92, 30, 68];

/** Lines of code being read, for the wait during a scan */
export function ScanSweep() {
  return (
    <div aria-hidden className="relative p-5 space-y-2.5 rounded-2xl sky overflow-hidden">
      {LINES.map((width, i) => (
        <span
          key={i}
          className="block h-2 rounded-full bg-white animate-pulsebar"
          style={{ width: `${width}%`, marginLeft: `${(i % 3) * 5}%`, animationDelay: `${i * 130}ms` }}
        />
      ))}
      <span className="absolute inset-y-0 left-0 w-1/4 bg-gradient-to-r from-transparent to-white/50 border-r-2 border-white animate-sweep" />
    </div>
  );
}
