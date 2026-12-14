/**
 * Applies theme and motion preferences to <html>. The last values are mirrored
 * in localStorage so the first paint already uses the right theme.
 */
import type { Settings } from '../../../shared/schemas/profile.ts';

const STORAGE_KEY = 'larnape:appearance';

type Appearance = Pick<Settings, 'theme' | 'motion' | 'sound'>;

function systemPrefersLight(): boolean {
  return window.matchMedia?.('(prefers-color-scheme: light)').matches ?? false;
}

export function resolvedTheme(theme: Settings['theme']): 'dark' | 'light' {
  if (theme === 'system') return systemPrefersLight() ? 'light' : 'dark';
  return theme;
}

export function applyAppearance(appearance: Appearance): void {
  const root = document.documentElement;
  root.dataset.theme = resolvedTheme(appearance.theme);
  if (appearance.motion === 'reduced') root.dataset.motion = 'reduced';
  else delete root.dataset.motion;
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(appearance));
  } catch {
    // Storage can be blocked; the server copy still wins on the next load.
  }
}

/** Called before React renders, to avoid a flash of the wrong theme. */
export function applyStoredAppearance(): void {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) applyAppearance(JSON.parse(stored) as Appearance);
  } catch {
    // Ignore broken values: defaults are fine.
  }
}

export function prefersReducedMotion(motion: Settings['motion']): boolean {
  return (
    motion === 'reduced' ||
    (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ?? false)
  );
}
