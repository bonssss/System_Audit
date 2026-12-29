'use client';

import React, { useEffect, useRef } from 'react';

/** A row of checks that slides sideways as the page scrolls. With reduced motion it is a row to scroll by hand. */
export function CheckCards({ checks }: { checks: { title: string; why: string; area: string }[] }) {
  const row = useRef<HTMLUListElement>(null);

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const el = row.current!;
    const update = () => {
      const box = el.parentElement!.getBoundingClientRect();
      if (box.bottom < 0 || box.top > window.innerHeight) return;
      const seen = (window.innerHeight - box.top) / (window.innerHeight + box.height);
      el.style.transform = `translateX(${-(el.scrollWidth - window.innerWidth) * seen}px)`;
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
    <div className="overflow-x-clip motion-reduce:overflow-x-auto" tabIndex={-1}>
      <ul ref={row} className="w-max flex gap-4 px-4 will-change-transform">
        {checks.map(({ title, why, area }) => (
          <li key={title} className="w-72 sm:w-80 p-7 flex flex-col rounded-3xl bg-surface">
            <span className="self-start px-3 py-1 rounded-full bg-background text-sm font-semibold text-brand">{area}</span>
            <h3 className="mt-12 font-display text-3xl leading-[1.08] text-balance">{title}</h3>
            <p className="mt-3 text-base text-muted-foreground">{why}</p>
          </li>
        ))}
      </ul>
    </div>
  );
}
