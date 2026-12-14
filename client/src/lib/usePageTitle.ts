import { useEffect } from 'react';

/** Sets the browser tab title, so screen readers and the history list show where you are. */
export function usePageTitle(title: string): void {
  useEffect(() => {
    document.title = `${title} · Larnape`;
  }, [title]);
}
