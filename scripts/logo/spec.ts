/**
 * The numbers behind the Larnape logo. Change them here and run `npm run logo:build`.
 */
import type { LockupSpec } from './compose.ts';
import type { SymbolSpec } from './symbol.ts';
import type { WordmarkSpec } from './wordmark.ts';

/** The symbol for normal sizes (from about 48 px up). */
export const SYMBOL: SymbolSpec = {
  step: 50,
  ratios: [1, 1.6, 2.4],
  slant: 12,
  turn: 25,
  turnMode: 'skew',
  evenStroke: true,
  pageWidth: 34,
  gap: 9,
  spine: 18,
  lift: 18,
  spineReach: 4,
  edge: 3.5,
  hairline: 2,
  fold: 0.3,
  foldCorner: 'left',
};

/**
 * The same symbol drawn for 16 to 32 px, where hairlines disappear: no sheet edges,
 * wider gaps and a thicker spine. Angles, ratios and colors stay the same.
 */
export const SYMBOL_SMALL: SymbolSpec = {
  ...SYMBOL,
  // At 16 px wide: a 2 px spine, 1 px gaps and pages about 2.5 px wide.
  step: 32.5,
  pageWidth: 26,
  gap: 10,
  spine: 20,
  lift: 12,
  spineReach: 0,
  edge: 0,
};

export const WORDMARK: WordmarkSpec = {
  xHeight: 100,
  stem: 17.5,
  thin: 15,
  overshoot: 1.6,
  bowl: 104,
  arch: 88,
  archRise: 1.04,
  ascender: 146,
  bookmark: 9,
  descender: -42,
  chamfer: 9,
  rTerminal: 50,
  eBar: 44,
  eTerminal: 325,
  sides: { straight: 11.5, round: 7, arm: 4.5 },
  // -2% of the em (the x-height is about 0.55 em).
  tracking: -3.6,
};

export const LOCKUP: LockupSpec = {
  symbol: SYMBOL,
  wordmark: WORDMARK,
  // The symbol stands two x-heights tall, on the baseline, a third of an x-height from the name.
  symbolHeight: 2 * WORDMARK.xHeight,
  gap: WORDMARK.xHeight / 3,
};
