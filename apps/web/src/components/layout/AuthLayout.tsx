'use client';

import React, { useRef } from 'react';
import Link from 'next/link';
import { Words } from '@/components/landing/Appear';
import { ProblemsCard, ScoreCard } from '@/components/landing/SampleCards';
import { usePointerDrift } from '@/lib/use-pointer-drift';
import { cn } from '@/lib/utils';
import { Brand } from './Brand';
import { ThemeToggle } from './ThemeToggle';

const bank = 'absolute left-1/2 max-w-none pointer-events-none select-none dark:opacity-30';

/** The sky with a card on it, for signing in, signing up and resetting a password */
export function AuthLayout({ pitch, children }: { pitch: string; children: React.ReactNode }) {
  const sky = useRef<HTMLDivElement>(null);
  usePointerDrift(sky);

  return (
    <div
      ref={sky}
      className="relative flex-1 m-3 min-h-[calc(100svh_-_1.5rem)] rounded-[2rem] sky overflow-hidden flex flex-col [--x:0] [--y:0]"
    >
      <img
        src="/sky/cloud.webp"
        alt=""
        className="absolute max-lg:hidden top-[9%] -right-[5%] w-[22vw] opacity-80 dark:opacity-30 [translate:calc(var(--x)*-22px)_calc(var(--y)*-10px)]"
      />
      {/* Starts below the headline at every window size, because white on white can't be read */}
      <div className="absolute inset-x-0 bottom-0 top-[max(46%,25rem)]">
        <img src="/sky/clouds.webp" alt="" className={cn(bank, 'w-[114%] h-full -ml-[57%] object-cover object-top [translate:calc(var(--x)*-12px)_0]')} />
      </div>

      <header className="relative p-4 sm:p-7 flex items-center justify-between text-white">
        <Link href="/">
          <Brand />
        </Link>
        <ThemeToggle className="text-white hover:text-white hover:bg-white/20" />
      </header>

      <div className="relative flex-1 w-full max-w-6xl mx-auto px-3 sm:px-8 pb-10 grid lg:grid-cols-[1fr_27rem] items-center gap-12">
        <div className="self-start max-lg:hidden pt-[6vh] text-white">
          <p className="drop-now font-display text-[clamp(4rem,6.2vw,6rem)] leading-[0.95]">
            <Words text={pitch} />
          </p>
          {/* Decoration: the same example cards as on the home page */}
          <div aria-hidden className="relative h-80 mt-[8vh]">
            <div className="absolute left-0 top-6 [translate:calc(var(--x)*12px)_calc(var(--y)*8px)]">
              <ProblemsCard className="w-72 -rotate-[8deg] animate-rise [animation-duration:1s] [animation-delay:500ms]" />
            </div>
            <div className="absolute left-56 top-0 [translate:calc(var(--x)*24px)_calc(var(--y)*16px)]">
              <ScoreCard className="w-72 rotate-[5deg] bg-white animate-rise [animation-duration:1s] [animation-delay:350ms]" />
            </div>
          </div>
        </div>

        <div className="w-full max-w-md mx-auto p-5 sm:p-9 rounded-[2rem] bg-background dark:bg-surface text-foreground shadow-[0_30px_80px_-20px_rgb(10_40_90/0.5)] animate-rise [animation-duration:0.8s]">
          {children}
        </div>
      </div>

      <img
        src="/sky/clouds.webp"
        alt=""
        className={cn(bank, 'top-[calc(100%_-_7rem)] w-[max(150%,1700px)] -ml-[max(75%,850px)] -scale-x-100 [translate:calc(var(--x)*26px)_0]')}
      />
    </div>
  );
}
