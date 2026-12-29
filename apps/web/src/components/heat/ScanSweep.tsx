import React from 'react';

const LINES = [62, 88, 40, 74, 55, 92, 30, 68];

/** Lines of code being read, for the wait during a scan */
export function ScanSweep() {
  return (
    <div aria-hidden className="relative p-5 space-y-2.5 rounded-xl bg-[#0f0818] overflow-hidden">
      {LINES.map((width, i) => (
        <span
          key={i}
          className="block h-2 rounded-sm bg-[#54409c] animate-heat"
          style={{ width: `${width}%`, marginLeft: `${(i % 3) * 5}%`, animationDelay: `${i * 130}ms` }}
        />
      ))}
      <span className="absolute inset-y-0 left-0 w-1/4 bg-gradient-to-r from-transparent to-[#ff8a1a]/60 border-r-2 border-[#ffd447] animate-sweep" />
    </div>
  );
}
