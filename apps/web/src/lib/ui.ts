/**
 * Class names shared by every page, so that buttons and fields look the same everywhere.
 * On plain backgrounds the main action is blue. On the sky it is white, because blue would disappear.
 */
const button =
  'min-h-[2.75rem] px-5 inline-flex items-center justify-center gap-2 rounded-xl border text-[0.9375rem] font-semibold leading-none whitespace-nowrap select-none transition-[background-color,border-color,box-shadow] duration-150 disabled:opacity-55 disabled:cursor-not-allowed';

export const primaryButton = `${button} border-transparent bg-primary text-primary-foreground shadow-sm hover:bg-primary-hover`;
export const secondaryButton = `${button} border-border-strong bg-background text-foreground shadow-sm hover:bg-surface-hover`;
export const dangerButton = `${button} border-transparent bg-[#be123c] text-white shadow-sm hover:bg-[#9f1239]`;
export const skyButton = `${button} border-transparent bg-white text-[#131313] shadow-sm hover:bg-[#e6eefb]`;
export const skySecondaryButton = `${button} border-white/50 bg-[#0b2f66] text-white shadow-sm hover:bg-[#13407f]`;
/** Added to any of the buttons above */
export const largeButton = 'min-h-[3.25rem] px-7 text-[1.0625rem]';
export const iconButton =
  'w-11 h-11 flex-none flex items-center justify-center rounded-xl text-muted-foreground hover:text-foreground hover:bg-surface-hover transition-colors disabled:opacity-55';
export const textLink = 'min-h-[2.75rem] inline-flex items-center text-base font-semibold text-foreground underline underline-offset-4 decoration-border-strong hover:decoration-current cursor-pointer';

export const field =
  'w-full min-w-0 min-h-[2.75rem] px-4 rounded-xl border border-border-strong bg-background text-base text-foreground placeholder:text-muted-foreground';
export const fieldLabel = 'block mb-1.5 text-sm font-semibold text-foreground';
export const panel = 'bg-surface border border-border rounded-3xl';
export const page = 'w-full max-w-6xl mx-auto px-3 sm:px-6 pt-3 sm:pt-5 pb-24';
export const pageTitle = 'font-display text-5xl sm:text-6xl leading-none text-foreground text-balance';
export const sectionTitle = 'font-display text-3xl sm:text-4xl leading-none text-foreground';
