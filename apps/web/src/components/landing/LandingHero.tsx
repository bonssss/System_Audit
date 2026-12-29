'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Pause, Play } from 'lucide-react';
import { secondaryButton } from '@/lib/ui';
import { cn } from '@/lib/utils';
import { SkyLabel, Words } from './Appear';
import { StartLink } from './LandingActions';
import { FixCard, ProblemsCard, ScoreCard } from './SampleCards';

const cloudBank = 'absolute left-1/2 max-w-none pointer-events-none select-none';

export function LandingHero() {
  const section = useRef<HTMLElement>(null);
  const [isPaused, setIsPaused] = useState(false);

  // --x and --y follow the pointer from -1 to 1, --s goes from 0 to 1 as the sky scrolls away
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || isPaused) return;
    const el = section.current!;
    let frame = 0;
    const now = { x: 0, y: 0 };
    const goal = { x: 0, y: 0 };
    const step = () => {
      now.x += (goal.x - now.x) * 0.07;
      now.y += (goal.y - now.y) * 0.07;
      el.style.setProperty('--x', now.x.toFixed(3));
      el.style.setProperty('--y', now.y.toFixed(3));
      frame = Math.abs(goal.x - now.x) + Math.abs(goal.y - now.y) > 0.004 ? requestAnimationFrame(step) : 0;
    };
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      goal.x = (e.clientX / window.innerWidth) * 2 - 1;
      goal.y = (e.clientY / window.innerHeight) * 2 - 1;
      if (!frame) frame = requestAnimationFrame(step);
    };
    const onScroll = () => {
      const box = el.getBoundingClientRect();
      if (box.bottom > 0) el.style.setProperty('--s', Math.min(1, Math.max(0, -box.top / box.height)).toFixed(4));
    };
    onScroll();
    el.addEventListener('pointermove', onMove);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      el.removeEventListener('pointermove', onMove);
      window.removeEventListener('scroll', onScroll);
    };
  }, [isPaused]);

  const togglePause = () => {
    section.current!.closest<HTMLElement>('[data-landing]')!.dataset.paused = String(!isPaused);
    setIsPaused(!isPaused);
  };

  return (
    <section ref={section} className="relative m-3 h-[max(calc(100svh_+_9rem),58rem)] rounded-[2rem] sky text-white overflow-hidden [--s:0] [--x:0] [--y:0]">
      <img
        src="/sky/cloud.webp"
        alt=""
        className="absolute max-md:hidden top-[7%] -left-[5%] w-[19vw] opacity-80 [translate:calc(var(--x)*-14px)_calc(var(--s)*220px)] animate-drift"
      />
      <img
        src="/sky/cloud.webp"
        alt=""
        className="absolute max-md:hidden top-[27%] -right-[6%] w-[25vw] opacity-90 [translate:calc(var(--x)*-26px)_calc(var(--s)*140px)] animate-drift [animation-direction:alternate-reverse]"
      />
      <img
        src="/sky/clouds.webp"
        alt=""
        className={cn(cloudBank, 'bottom-0 w-[max(116%,1300px)] -ml-[max(58%,650px)] [translate:calc(var(--x)*-12px)_calc(var(--s)*110px)] animate-drift')}
      />

      <div className="relative px-4 pt-28 sm:pt-32 text-center">
        <SkyLabel onSky>Checks your code before you ship</SkyLabel>
        <h1 className="drop-now mt-6 max-w-4xl mx-auto font-display text-[clamp(3.5rem,8vw,7rem)] leading-[0.98] text-balance">
          <Words text="Ship with a *clear* head" />
        </h1>
        <p className="mt-6 max-w-xl mx-auto text-lg sm:text-xl text-pretty">
          Scan a GitHub repo or a .zip. You get a short list of what to fix, worst first, and how to fix it.
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <StartLink className="min-h-13 px-7 text-lg" />
          <Link href="#example" className={cn(secondaryButton, 'min-h-13 px-7 text-lg border-transparent bg-white')}>
            See an example
          </Link>
        </div>
      </div>

      <div className="absolute inset-x-0 bottom-20 h-80 [translate:0_calc(var(--s)*-90px)]">
        <div className="absolute left-1/2 bottom-0 -ml-[30.5rem] [translate:calc(var(--x)*14px)_calc(var(--y)*10px)]">
          <ProblemsCard className="w-80 [rotate:calc(-9deg_-_var(--s)*14deg)] animate-rise [animation-duration:1.1s] [animation-delay:650ms] max-sm:hidden" />
        </div>
        <div className="absolute left-1/2 bottom-0 ml-[10.5rem] [translate:calc(var(--x)*14px)_calc(var(--y)*10px)]">
          <FixCard className="w-80 [rotate:calc(9deg_+_var(--s)*14deg)] animate-rise [animation-duration:1.1s] [animation-delay:800ms] max-sm:hidden" />
        </div>
        <div className="absolute left-1/2 bottom-4 -ml-40 sm:-ml-44 [translate:calc(var(--x)*26px)_calc(var(--y)*18px)]">
          <ScoreCard className="w-80 sm:w-[22rem] bg-white animate-rise [animation-duration:1.1s] [animation-delay:450ms]" />
        </div>
      </div>

      {/* In front of the cards, so that they rise out of the clouds */}
      <img
        src="/sky/clouds.webp"
        alt=""
        className={cn(cloudBank, 'w-[max(150%,1700px)] -ml-[max(75%,850px)] top-[calc(100%_-_11rem)] -scale-x-100 [translate:calc(var(--x)*30px)_calc(var(--s)*-60px)]')}
      />

      <button
        type="button"
        onClick={togglePause}
        aria-label={isPaused ? 'Play the animation' : 'Pause the animation'}
        className="motion-reduce:hidden absolute right-4 bottom-4 w-11 h-11 flex items-center justify-center rounded-full bg-white text-[#131313] hover:bg-[#e9edf2] transition-colors"
      >
        {isPaused ? <Play aria-hidden className="w-5 h-5" /> : <Pause aria-hidden className="w-5 h-5" />}
      </button>
    </section>
  );
}
