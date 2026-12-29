'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Pause, Play } from 'lucide-react';
import { iconButton, largeButton, skySecondaryButton } from '@/lib/ui';
import { usePointerDrift } from '@/lib/use-pointer-drift';
import { cn } from '@/lib/utils';
import { SkyLabel, Words } from './Appear';
import { StartLink } from './LandingActions';
import { FixCard, ProblemsCard, ScoreCard } from './SampleCards';

export function LandingHero() {
  const section = useRef<HTMLElement>(null);
  const [isPaused, setIsPaused] = useState(false);

  usePointerDrift(section, isPaused);

  // --s goes from 0 to 1 as the sky scrolls away
  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || isPaused) return;
    const el = section.current!;
    const onScroll = () => {
      const box = el.getBoundingClientRect();
      if (box.bottom > 0) el.style.setProperty('--s', Math.min(1, Math.max(0, -box.top / box.height)).toFixed(4));
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, [isPaused]);

  const togglePause = () => {
    section.current!.closest<HTMLElement>('[data-landing]')!.dataset.paused = String(!isPaused);
    setIsPaused(!isPaused);
  };

  return (
    <section ref={section} className="relative m-3 min-h-[calc(100svh_+_9rem)] flex flex-col rounded-[2rem] sky text-white overflow-hidden [--s:0] [--x:0] [--y:0]">
      <img
        src="/sky/cloud.webp"
        alt=""
        className="absolute max-lg:hidden top-[3rem] -left-[5%] w-[17vw] opacity-80 night-cloud [translate:calc(var(--x)*-14px)_calc(var(--s)*220px)] animate-drift"
      />
      <img
        src="/sky/cloud.webp"
        alt=""
        className="absolute max-lg:hidden top-[7rem] -right-[7%] w-[22vw] opacity-90 night-cloud [translate:calc(var(--x)*-26px)_calc(var(--s)*140px)] animate-drift [animation-direction:alternate-reverse]"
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
          <StartLink onSky className={largeButton} />
          <Link href="#example" className={cn(skySecondaryButton, largeButton)}>
            See an example
          </Link>
        </div>
      </div>

      {/* The clouds start below the text at every window size, because white on white can't be read */}
      <div className="relative flex-1 mt-6 min-h-[33rem]">
        <img
          src="/sky/clouds.webp"
          alt=""
          className="absolute inset-y-0 -left-[7%] w-[114%] h-full max-w-none object-cover object-top pointer-events-none select-none night-cloud [translate:calc(var(--x)*-12px)_calc(var(--s)*110px)] animate-drift"
        />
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
      </div>

      {/* In front of the cards, so that they rise out of the clouds */}
      <img
        src="/sky/clouds.webp"
        alt=""
        className="absolute left-1/2 max-w-none pointer-events-none select-none night-cloud w-[max(150%,1700px)] -ml-[max(75%,850px)] top-[calc(100%_-_11rem)] -scale-x-100 [translate:calc(var(--x)*30px)_calc(var(--s)*-60px)]"
      />

      <button
        type="button"
        onClick={togglePause}
        aria-label={isPaused ? 'Play the animation' : 'Pause the animation'}
        className={cn(iconButton, 'motion-reduce:hidden absolute right-4 bottom-4 bg-white text-[#131313]')}
      >
        {isPaused ? <Play aria-hidden className="w-5 h-5" /> : <Pause aria-hidden className="w-5 h-5" />}
      </button>
    </section>
  );
}
