/**
 * Texts that the domain builds and the screen shows in the person's language
 * (docs/adr/0014). The key is the Portuguese text with {placeholders}; the
 * screen looks it up in the dictionary of the chosen language and fills it in.
 */
export type TextParam = string | number | Text | { list: TextParam[] };

export interface Text {
  key: string;
  params?: Record<string, TextParam>;
}

export const text = (key: string, params?: Record<string, TextParam>): Text =>
  params ? { key, params } : { key };

/** A value that is itself a key to translate (like a fundamental label). */
export const label = (key: string): Text => ({ key });

export interface Translator {
  /** The text of a key in the target language (the key itself when missing). */
  translate: (key: string) => string;
  /** "e" in Portuguese, "and" in English. */
  conjunction: string;
}

function joinList(items: string[], conjunction: string): string {
  if (items.length <= 1) return items[0] ?? '';
  return `${items.slice(0, -1).join(', ')} ${conjunction} ${items[items.length - 1]}`;
}

function formatParam(param: TextParam, translator: Translator): string {
  if (typeof param === 'number') return String(param);
  if (typeof param === 'string') return param;
  if ('list' in param)
    return joinList(
      param.list.map((p) => formatParam(p, translator)),
      translator.conjunction,
    );
  return formatText(param, translator);
}

/** Fills the {placeholders} of a template. */
export function fill(template: string, values: Record<string, string>): string {
  return template.replace(/\{(\w+)\}/g, (match, name: string) => values[name] ?? match);
}

export function formatText(value: Text | string, translator: Translator): string {
  if (typeof value === 'string') return translator.translate(value);
  const template = translator.translate(value.key);
  if (!value.params) return template;
  const values: Record<string, string> = {};
  for (const [name, param] of Object.entries(value.params))
    values[name] = formatParam(param, translator);
  return fill(template, values);
}

/** Portuguese, the language the keys are written in. */
export const PORTUGUESE: Translator = { translate: (key) => key, conjunction: 'e' };
