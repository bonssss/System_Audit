import React from 'react';
import { pageTitle } from '@/lib/ui';
import { cn } from '@/lib/utils';

interface SkyHeaderProps {
  title: string;
  /** A line above the title */
  above?: React.ReactNode;
  note?: React.ReactNode;
  /** Use the sky buttons here */
  actions?: React.ReactNode;
  /** Cards that sit in the clouds */
  children?: React.ReactNode;
}

/** The top of every signed-in page. The clouds always start below the text, because white on white can't be read. */
export function SkyHeader({ title, above, note, actions, children }: SkyHeaderProps) {
  const clouds = (className: string) => (
    <div aria-hidden className={cn('absolute overflow-hidden rounded-b-[2rem]', className)}>
      <img src="/sky/clouds.webp" alt="" className="w-full h-full object-cover object-top dark:opacity-30" />
    </div>
  );
  return (
    <header className="relative z-10 p-5 sm:p-9 rounded-[2rem] sky-low">
      {!children && clouds('inset-x-0 bottom-0 h-16 sm:h-20')}
      <div className={cn('relative flex flex-wrap items-end justify-between gap-5 text-white', !children && 'pb-14 sm:pb-16')}>
        <div className="flex-1 basis-80 min-w-0">
          {above && <p className="mb-2 text-base break-words">{above}</p>}
          <h1 className={cn(pageTitle, 'text-white break-words')}>{title}</h1>
          {note && <p className="mt-3 max-w-prose text-base sm:text-lg">{note}</p>}
        </div>
        {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
      </div>
      {children && (
        <div className="relative mt-8 sm:mt-10">
          {clouds('-inset-x-5 sm:-inset-x-9 -bottom-5 sm:-bottom-9 top-6')}
          <div className="relative">{children}</div>
        </div>
      )}
    </header>
  );
}
