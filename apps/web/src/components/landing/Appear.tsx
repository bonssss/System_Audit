'use client';

import React, { useEffect, useRef } from 'react';
import { cn } from '@/lib/utils';

/** Holds back .drop-word and .appear-item children until they scroll into view. Without JavaScript they are simply there. */
export function Appear({ children, className }: { children: React.ReactNode; className?: string }) {
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = box.current!;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (el.getBoundingClientRect().top < window.innerHeight) return;
    el.classList.add('appear-wait');
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        el.classList.add('appear-done');
        el.classList.remove('appear-wait');
        observer.disconnect();
      },
      // Small, because the footer can't scroll any higher than the bottom of the window
      { rootMargin: '0px 0px -24px 0px' }
    );
    observer.observe(el);
    return () => {
      observer.disconnect();
      el.classList.remove('appear-wait');
    };
  }, []);

  return (
    <div ref={box} className={className}>
      {children}
    </div>
  );
}

/** One span per word, so that they can move one by one. Words between *stars* are in italics. */
export function Words({ text }: { text: string }) {
  return text.split(' ').map((word, i) => {
    const plain = word.replaceAll('*', '');
    return (
      <React.Fragment key={i}>
        <span className="drop-word" style={{ '--i': i } as React.CSSProperties}>
          {word.startsWith('*') ? <em>{plain}</em> : plain}
        </span>{' '}
      </React.Fragment>
    );
  });
}

export function SectionHeading({ label, text, children, onSky = false }: { label: string; text: string; children?: React.ReactNode; onSky?: boolean }) {
  return (
    <Appear className={cn('max-w-3xl mx-auto px-4 text-center', onSky && 'text-white')}>
      <SkyLabel onSky={onSky}>{label}</SkyLabel>
      <h2 className="mt-6 font-display text-[clamp(2.75rem,5.6vw,4.75rem)] leading-[1.02] text-balance">
        <Words text={text} />
      </h2>
      {children && <p className={cn('mt-5 max-w-xl mx-auto text-lg text-pretty', !onSky && 'text-muted-foreground')}>{children}</p>}
    </Appear>
  );
}

export function SkyLabel({ children, onSky }: { children: React.ReactNode; onSky?: boolean }) {
  return (
    <span className={cn('inline-flex items-center gap-2 px-4 py-1.5 rounded-full text-sm font-semibold', onSky ? 'bg-[#0b2f66] text-white' : 'bg-surface text-foreground')}>
      <span aria-hidden className={cn('w-2 h-2 rounded-full', onSky ? 'bg-white' : 'bg-brand')} />
      {children}
    </span>
  );
}
