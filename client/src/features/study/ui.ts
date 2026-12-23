/** Class names of links that look like buttons, shared by the study screens. */
const BASE =
  'inline-flex min-h-12 items-center justify-center gap-2 rounded-full px-6 font-bold no-underline transition-colors duration-150';

export const LINK = {
  primary: `${BASE} bg-accent text-on-accent hover:bg-accent-hover`,
  secondary: `${BASE} border border-line-strong text-text hover:border-text hover:bg-raised`,
  /** On the big color screen, which is the same in both themes. */
  onScreen: `${BASE} bg-ink text-white hover:bg-[#2f3a55]`,
  onScreenQuiet: `${BASE} border-2 border-ink text-ink hover:bg-ink/10`,
  /** Text with a finger-sized target. */
  plain: 'inline-flex min-h-11 items-center gap-1.5 font-bold',
} as const;

/** The big color screen (docs/adr/0017): at most one per page. */
export const SCREEN =
  'scanlines relative overflow-hidden rounded-[var(--radius-screen)] px-6 py-8 text-ink sm:px-10 sm:py-11';
