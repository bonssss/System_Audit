'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Pause, Play } from 'lucide-react';
import { HeatField, HotSpot } from '@/components/heat/HeatField';
import { Brand } from '@/components/layout/Brand';
import { LandingNavActions, LandingStartLink } from './LandingActions';

// The same five problems as in the example report further down
const SPOTS: HotSpot[] = [
  { title: 'Open to SQL injection', place: 'src/orders.ts:42', x: 0.48, z: -0.5, heat: 1.1 },
  { title: 'Open to command injection', place: 'src/thumbnails.ts:18', x: -0.2, z: -0.28, heat: 1 },
  { title: 'Query inside a loop', place: 'src/invoices.ts:27', x: 0.84, z: 0.15, heat: 0.78 },
  { title: 'Risky lodash version', place: 'package.json', x: -0.8, z: -0.6, heat: 0.75 },
  { title: 'No fixed image version', place: 'Dockerfile:1', x: 0.56, z: 0.72, heat: 0.55 },
];

const between = (v: number, from: number, to: number) => Math.min(1, Math.max(0, (v - from) / (to - from)));

export function LandingHero() {
  const section = useRef<HTMLElement>(null);
  const intro = useRef<HTMLDivElement>(null);
  const calm = useRef<HTMLParagraphElement>(null);
  const hot = useRef<HTMLParagraphElement>(null);
  const progress = useRef(0);
  const [isPaused, setIsPaused] = useState(false);

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const show = (el: HTMLElement | null, amount: number, move: number) => {
      if (!el) return;
      el.style.opacity = String(amount);
      el.style.transform = `translateY(${move}px)`;
      el.style.visibility = amount === 0 ? 'hidden' : 'visible';
    };
    const update = () => {
      const box = section.current!.getBoundingClientRect();
      const p = between(-box.top, 0, box.height - window.innerHeight);
      progress.current = p;
      const gone = between(p, 0.06, 0.24);
      show(intro.current, 1 - gone, gone * -80);
      show(calm.current, between(p, 0.28, 0.38) - between(p, 0.54, 0.62), (1 - between(p, 0.28, 0.38)) * 50);
      show(hot.current, between(p, 0.66, 0.76), (1 - between(p, 0.66, 0.76)) * 50);
    };
    update();
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    return () => {
      window.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
    };
  }, []);

  const caption =
    'invisible motion-reduce:hidden absolute inset-x-4 sm:inset-x-10 bottom-[7svh] font-display max-w-[7.5em] text-[clamp(2.5rem,min(7.4vw,14svh),7.5rem)] leading-[0.92] text-balance';

  return (
    <section ref={section} className="relative h-[340svh] motion-reduce:h-auto">
      <div className="sticky motion-reduce:relative top-0 h-svh min-h-[640px] overflow-hidden">
        <HeatField spots={SPOTS} showLabels progress={progress} isPaused={isPaused} />

        <header className="relative z-10 px-4 sm:px-10 py-4 flex items-center justify-between gap-4">
          <Link href="/">
            <Brand />
          </Link>
          <LandingNavActions />
        </header>

        <div ref={intro} className="relative z-10 px-4 sm:px-10 pt-[3svh] sm:pt-[4svh]">
          <h1 className="font-display text-[clamp(3rem,min(8.8vw,15.5svh),9rem)] leading-[0.92]">
            <span className="block heat-line [--w:70%]">See where </span>
            <span className="block heat-line [--w:95%] [animation-delay:120ms]">your code </span>
            <span className="block heat-line [--w:135%] [animation-delay:240ms]">runs hot.</span>
          </h1>
          <div className="mt-6 sm:mt-8 max-w-md space-y-6">
            <p className="text-lg sm:text-xl leading-snug bg-[#0f0818]/80 shadow-[0_0_28px_22px_rgba(15,8,24,0.8)]">
              Scan a GitHub repo or a .zip. You get the few things worth fixing before you ship, worst first, and how to fix each one.
            </p>
            <LandingStartLink />
          </div>
        </div>

        <p ref={calm} className={caption}>
          Most of it is fine.
        </p>
        <p ref={hot} className={caption}>
          These five spots aren&apos;t.
        </p>

        <button
          type="button"
          onClick={() => setIsPaused(!isPaused)}
          aria-label={isPaused ? 'Play the animation' : 'Pause the animation'}
          className="motion-reduce:hidden absolute z-10 right-3 sm:right-9 bottom-4 w-11 h-11 flex items-center justify-center rounded-lg text-white/80 hover:text-white hover:bg-white/10"
        >
          {isPaused ? <Play aria-hidden className="w-5 h-5" /> : <Pause aria-hidden className="w-5 h-5" />}
        </button>
      </div>
    </section>
  );
}
