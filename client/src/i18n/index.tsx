/**
 * The language of the whole interface (docs/adr/0014).
 *
 * The Portuguese text is the key: `t('Continuar')` shows "Continuar" in
 * Portuguese and the dictionary entry in English. Texts that live in data
 * (menus, steps, labels) are marked with `msg('...')` so the coverage test
 * finds them, and translated with `t()` when shown.
 */
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { EN } from './en.ts';
import { fill, formatText, type Text, type Translator } from '../../../shared/i18n/text.ts';
import {
  formatDate,
  formatWeekday,
  type DatePrecision,
  type IsoDate,
} from '../../../shared/domain/calendar.ts';
import { setupValidationLanguage } from '../../../shared/schemas/locale.ts';
import { LANGUAGES, type Language } from '../../../shared/schemas/profile.ts';

const STORAGE_KEY = 'larnape:language';

const TRANSLATORS: Record<Language, Translator> = {
  'pt-BR': { translate: (key) => key, conjunction: 'e' },
  en: { translate: (key) => EN[key] ?? key, conjunction: 'and' },
};

/** Marks a Portuguese text kept in data, so the coverage test can find it. */
export function msg<T extends string>(key: T): T {
  return key;
}

/** The language chosen on this device, used before a person exists (the onboarding). */
export function storedLanguage(): Language {
  try {
    const value = localStorage.getItem(STORAGE_KEY);
    return (LANGUAGES as readonly string[]).includes(value ?? '') ? (value as Language) : 'pt-BR';
  } catch {
    return 'pt-BR';
  }
}

export function rememberLanguage(language: Language): void {
  try {
    localStorage.setItem(STORAGE_KEY, language);
  } catch {
    // Without storage the choice lasts until the page closes.
  }
}

export interface I18n {
  language: Language;
  /** Translates a Portuguese key and fills its {placeholders}. */
  t: (key: string, params?: Record<string, string | number>) => string;
  /** Translates a text built by the domain (see shared/i18n/text.ts). */
  tx: (value: Text | string) => string;
  date: (date: IsoDate, precision?: DatePrecision | 'short') => string;
  weekday: (date: IsoDate) => string;
  /** Joins words with commas and "e" / "and". */
  list: (items: readonly string[]) => string;
}

export function makeI18n(language: Language): I18n {
  const translator = TRANSLATORS[language];
  const t: I18n['t'] = (key, params) => {
    const template = translator.translate(key);
    if (!params) return template;
    return fill(
      template,
      Object.fromEntries(Object.entries(params).map(([k, v]) => [k, String(v)])),
    );
  };
  return {
    language,
    t,
    tx: (value) => formatText(value, translator),
    date: (date, precision) => formatDate(date, precision, language),
    weekday: (date) => formatWeekday(date, language),
    list: (items) =>
      items.length <= 1
        ? (items[0] ?? '')
        : `${items.slice(0, -1).join(', ')} ${translator.conjunction} ${items.at(-1)}`,
  };
}

const I18nContext = createContext<I18n>(makeI18n('pt-BR'));

/** The language last applied to <html lang> and to Zod, which are global. */
let appliedLanguage: Language = 'pt-BR';

/**
 * Provides a language to everything below it. The app root uses the active
 * person's language; the onboarding nests its own, so a new person can pick a
 * language before they exist. The page language and Zod's messages are global,
 * so a provider that goes away (the onboarding, when you cancel) gives them
 * back to the language that was there before it.
 */
export function I18nProvider({ language, children }: { language: Language; children: ReactNode }) {
  const value = useMemo(() => makeI18n(language), [language]);
  useEffect(() => {
    const previous = appliedLanguage;
    appliedLanguage = language;
    document.documentElement.lang = language;
    setupValidationLanguage(language);
    return () => {
      appliedLanguage = previous;
      document.documentElement.lang = previous;
      setupValidationLanguage(previous);
    };
  }, [language]);
  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useI18n(): I18n {
  return useContext(I18nContext);
}

/** The language of this device before any person is chosen, and a way to change it. */
export function useDeviceLanguage(): [Language, (language: Language) => void] {
  const [language, setLanguage] = useState(storedLanguage);
  return [
    language,
    (next) => {
      rememberLanguage(next);
      setLanguage(next);
    },
  ];
}
