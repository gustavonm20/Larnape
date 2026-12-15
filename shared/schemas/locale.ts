/**
 * Zod's built-in messages ("Too small: expected number to be >=1") in the
 * language of the app. The server always uses Portuguese; the client switches
 * when the person picks another language (docs/adr/0014).
 */
import { config } from 'zod';
// One file per language: importing from 'zod/locales' would bundle every language.
import en from 'zod/v4/locales/en.js';
import ptBR from 'zod/v4/locales/pt-BR.js';
import type { Language } from './profile.ts';

export function setupValidationLanguage(language: Language): void {
  config(language === 'en' ? en() : ptBR());
}

export function setupPortugueseErrors(): void {
  setupValidationLanguage('pt-BR');
}
