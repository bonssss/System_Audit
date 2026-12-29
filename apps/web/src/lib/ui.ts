/** Class names shared by every page, so that buttons and fields look the same everywhere */
const button =
  'min-h-11 px-5 inline-flex items-center justify-center gap-2 rounded-full text-sm font-semibold transition-[background-color,transform] active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed';

export const primaryButton = `${button} bg-primary text-primary-foreground hover:bg-primary-hover`;
export const secondaryButton = `${button} border border-border bg-surface text-foreground hover:bg-surface-hover`;
export const field =
  'w-full min-w-0 min-h-11 px-4 rounded-2xl border border-border bg-surface text-base text-foreground placeholder:text-muted-foreground';
export const panel = 'bg-surface border border-border rounded-3xl';
export const page = 'w-full max-w-6xl mx-auto px-4 sm:px-6 pt-8 sm:pt-12 pb-24';
export const pageTitle = 'font-display text-5xl sm:text-6xl leading-none text-foreground text-balance';
