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

describe('strips (the same cardstock in both themes)', () => {
  const all = Object.fromEntries(
    [...css.matchAll(/--((?:strip|tab|break|on-break)[\w-]*):\s*(#[0-9a-f]{6})\s*;/gi)].map((m) => [
      m[1]!,
      m[2]!,
    ]),
  );
  const fills = Object.keys(all).filter(
    (name) => name.startsWith('strip-') && !name.startsWith('strip-ink'),
  );

  it('has a fill for every series plus a plain one', () => {
    expect(fills.sort()).toEqual(
      [
        'strip-career',
        'strip-cloud',
        'strip-code',
        'strip-data',
        'strip-languages',
        'strip-plain',
        'strip-security',
        'strip-systems',
        'strip-tools',
      ].sort(),
    );
  });

  it.each(['strip-ink', 'strip-ink-muted'])('%s is readable on every strip (≥ 4.5:1)', (ink) => {
    for (const fill of fills) {
      expect(contrastRatio(all[ink]!, all[fill]!), `${ink} on ${fill}`).toBeGreaterThanOrEqual(
        MIN_TEXT_CONTRAST,
      );
    }
  });

  it('the tab of each strip stands out from its fill (≥ 3:1)', () => {
    for (const fill of fills) {
      const tab = fill.replace('strip-', 'tab-');
      expect(contrastRatio(all[tab]!, all[fill]!), `${tab} on ${fill}`).toBeGreaterThanOrEqual(
        MIN_UI_CONTRAST,
      );
    }
  });

  it('text on a day break is readable', () => {
    expect(contrastRatio(all['on-break']!, all['break']!)).toBeGreaterThanOrEqual(
      MIN_TEXT_CONTRAST,
    );
  });
});

describe('contrastRatio', () => {
  it('matches the WCAG reference values', () => {
    expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21, 5);
    expect(contrastRatio('#ffffff', '#ffffff')).toBeCloseTo(1, 5);
    expect(contrastRatio('#eeebe3', '#0f1115')).toBeCloseTo(15.86, 2); // Phase 0 table
  });
});
