/**
 * Accessibility guard: every text and UI color pair in tokens.css must keep the
 * WCAG 2.2 AA contrast documented in Phase 0, in both themes.
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  MIN_TEXT_CONTRAST,
  MIN_UI_CONTRAST,
  contrastRatio,
} from '../../../shared/domain/contrast.ts';

const css = readFileSync(new URL('./tokens.css', import.meta.url), 'utf8');

function themeTokens(selector: string): Record<string, string> {
  const start = css.indexOf(selector);
  const block = css.slice(css.indexOf('{', start) + 1, css.indexOf('}', start));
  return Object.fromEntries(
    [...block.matchAll(/--([\w-]+):\s*(#[0-9a-f]{6})\s*;/gi)].map((m) => [m[1]!, m[2]!]),
  );
}

const themes = {
  dark: themeTokens("[data-theme='dark']"),
  light: themeTokens("[data-theme='light']"),
};

const TEXT_TOKENS = [
  'text',
  'text-muted',
  'text-subtle',
  'accent-text',
  'success',
  'danger',
  'info',
  'series-data',
  'series-code',
  'series-tools',
  'series-systems',
  'series-cloud',
  'series-security',
  'series-languages',
  'series-career',
];
const BACKGROUNDS = ['bg', 'surface', 'raised', 'sunken'];

describe.each(Object.entries(themes))('%s theme', (_name, tokens) => {
  it.each(TEXT_TOKENS)('%s is readable on every surface (≥ 4.5:1)', (token) => {
    for (const background of BACKGROUNDS) {
      const ratio = contrastRatio(tokens[token]!, tokens[background]!);
      expect(ratio, `${token} on ${background}`).toBeGreaterThanOrEqual(MIN_TEXT_CONTRAST);
    }
  });

  it('text on the accent button is readable', () => {
    expect(contrastRatio(tokens['on-accent']!, tokens['accent']!)).toBeGreaterThanOrEqual(
      MIN_TEXT_CONTRAST,
    );
  });

  it('focus ring, control borders and accent button edge stand out (≥ 3:1)', () => {
    for (const background of ['bg', 'surface', 'raised']) {
      for (const token of ['focus', 'border-strong', 'accent-border']) {
        const ratio = contrastRatio(tokens[token]!, tokens[background]!);
        expect(ratio, `${token} on ${background}`).toBeGreaterThanOrEqual(MIN_UI_CONTRAST);
      }
    }
  });
});

describe('color bars (the same in both themes)', () => {
  const all = Object.fromEntries(
    [...css.matchAll(/--((?:bar|ink)[\w-]*):\s*(#[0-9a-f]{6})\s*;/gi)].map((m) => [m[1]!, m[2]!]),
  );
  const fills = Object.keys(all).filter((name) => name.startsWith('bar-'));

  it('has a bar for every series plus a plain one', () => {
    expect(fills.sort()).toEqual(
      [
        'bar-career',
        'bar-cloud',
        'bar-code',
        'bar-data',
        'bar-languages',
        'bar-plain',
        'bar-security',
        'bar-systems',
        'bar-tools',
      ].sort(),
    );
  });

  it.each(['ink', 'ink-muted'])('%s is readable on every bar (≥ 4.5:1)', (ink) => {
    for (const fill of fills) {
      expect(contrastRatio(all[ink]!, all[fill]!), `${ink} on ${fill}`).toBeGreaterThanOrEqual(
        MIN_TEXT_CONTRAST,
      );
    }
  });

  it('white text on an ink button is readable', () => {
    expect(contrastRatio('#ffffff', all['ink']!)).toBeGreaterThanOrEqual(MIN_TEXT_CONTRAST);
  });
});
