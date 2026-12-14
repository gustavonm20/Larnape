/**
 * Zod's built-in messages ("Too small: expected number to be >=1") come in
 * English. The interface is in Brazilian Portuguese, so both the client and the
 * server switch Zod to its pt-BR messages once, at startup.
 */
import { config } from 'zod';
// Only the pt-BR file: importing from 'zod/locales' would bundle every language.
import ptBR from 'zod/v4/locales/pt-BR.js';

export function setupPortugueseErrors(): void {
  config(ptBR());
}
