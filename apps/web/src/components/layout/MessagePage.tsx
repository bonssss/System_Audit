import React from 'react';
import { page, pageTitle } from '@/lib/ui';
import { cn } from '@/lib/utils';

/** A whole page that says one thing, for pages that are missing or broken */
export function MessagePage({ title, children, actions }: { title: string; children: React.ReactNode; actions: React.ReactNode }) {
  return (
    <div className={cn(page, 'flex-1 flex')}>
      <div className="relative flex-1 min-h-[70vh] rounded-[2rem] sky-low overflow-hidden text-white">
        <div className="relative z-10 px-5 pt-[12vh] text-center">
          <h1 className={cn(pageTitle, 'text-white')}>{title}</h1>
          <p className="mt-4 mx-auto max-w-prose text-lg">{children}</p>
          <div className="mt-7 flex flex-wrap justify-center gap-2">{actions}</div>
        </div>
        {/* Starts below the text, because white on white can't be read */}
        <img src="/sky/clouds.webp" alt="" className="absolute inset-x-0 bottom-0 w-full h-[22%] object-cover object-top dark:opacity-30" />
      </div>
    </div>
  );
}
