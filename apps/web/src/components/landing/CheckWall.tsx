'use client';

import React, { useEffect, useRef } from 'react';
import { cn } from '@/lib/utils';

/** Rows of check names that slide past each other as the page scrolls */
export function CheckWall({ titles }: { titles: string[] }) {
  const wall = useRef<HTMLDivElement>(null);
  const size = Math.ceil(titles.length / 6);
  const rows = Array.from({ length: 6 }, (_, i) => titles.slice(i * size, (i + 1) * size));

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const update = () => {
      const box = wall.current!.getBoundingClientRect();
      if (box.bottom < 0 || box.top > window.innerHeight) return;
      const seen = (window.innerHeight - box.top) / (window.innerHeight + box.height);
      [...wall.current!.children].forEach((row, i) => {
        const room = Math.max(0, row.scrollWidth - window.innerWidth);
        const at = i % 2 ? 1 - seen : seen;
        (row as HTMLElement).style.transform = `translateX(${-room * at}px)`;
      });
    };
    update();
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    return () => {
      window.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
    };
  }, []);

  return (
    <div ref={wall} className="overflow-x-clip space-y-1 sm:space-y-2">
      {rows.map((row, i) => (
        <ul
          key={i}
          className="flex motion-reduce:flex-wrap gap-x-8 sm:gap-x-14 px-4 sm:px-10 font-display text-[clamp(1.75rem,4.6vw,4.25rem)] leading-tight whitespace-nowrap motion-reduce:whitespace-normal motion-reduce:text-2xl will-change-transform"
        >
          {row.map((title, j) => (
            <li key={title} className={cn('transition-colors duration-500 hover:duration-0 hover:text-[#ffd447]', (i + j) % 2 ? 'text-[#8d74c9]' : 'text-[#f5eefc]')}>
              {title}
            </li>
          ))}
        </ul>
      ))}
    </div>
  );
}
