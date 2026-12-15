import { useEffect } from 'react';
import { useI18n } from '../i18n/index.tsx';

/**
 * Sets the browser tab title, so screen readers and the history list show where
 * you are. The title is a Portuguese key, shown in the person's language.
 */
export function usePageTitle(title: string): void {
  const { t } = useI18n();
  const translated = t(title);
  useEffect(() => {
    document.title = `${translated} – Larnape`;
  }, [translated]);
}
