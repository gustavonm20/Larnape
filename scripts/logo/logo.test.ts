import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BRAND, PALETTES, boundsOfItems, lockupItems } from './compose.ts';
import { appFiles, favicon, logoFiles } from './files.ts';
import { deg } from './geometry.ts';
import type { Point } from './geometry.ts';
import { brandSheet } from './sheet.ts';
import { LOCKUP, SYMBOL, SYMBOL_SMALL } from './spec.ts';
import { buildSymbol } from './symbol.ts';

const root = new URL('../../', import.meta.url);
const marca = new URL('docs/marca/', root);

/** How far a line from `a` to `b` leans to the right of vertical, in degrees. */
const lean = (a: Point, b: Point): number => deg(Math.atan2(b.x - a.x, b.y - a.y));

describe('logo files', () => {
  it('match what the generator writes (run `npm run logo:build` after changing scripts/logo)', () => {
    const files = { ...logoFiles(), 'index.html': brandSheet() };
    for (const [name, content] of Object.entries(files)) {
      expect(readFileSync(new URL(name, marca), 'utf8'), name).toBe(content);
    }
    for (const [path, content] of Object.entries(appFiles())) {
      expect(readFileSync(new URL(path, root), 'utf8'), path).toBe(content);
    }
  });

  it('use only the four brand colors', () => {
    const allowed: string[] = Object.values(BRAND);
    for (const [name, svg] of Object.entries(logoFiles())) {
      for (const [hex] of svg.matchAll(/#[0-9a-f]{3,8}\b/gi)) {
        expect(allowed, `${name} uses ${hex}`).toContain(hex);
      }
    }
  });

  it('give every file a title for screen readers', () => {
    for (const svg of Object.values(logoFiles())) expect(svg).toContain('<title>Larnape</title>');
  });

  it('keep the ink on paper in light mode and switch it to paper in dark mode (favicon)', () => {
    expect(favicon('auto')).toContain(
      `@media (prefers-color-scheme:dark){.c0{fill:${BRAND.paper}}}`,
    );
    expect(favicon('auto')).toContain(`class="c0" fill="${BRAND.ink}"`);
    expect(favicon('dark')).not.toContain(BRAND.ink);
  });
});

describe('symbol construction', () => {
  for (const [name, spec] of [
    ['full', SYMBOL],
    ['small', SYMBOL_SMALL],
  ] as const) {
    const { guides } = buildSymbol(spec);

    it(`${name}: page heights keep the ratio 1 : 1.6 : 2.4`, () => {
      const first = guides.first.tl.y - guides.spineTop;
      const second = guides.second.tl.y - guides.second.bl.y;
      const lifting = guides.lifting.tl.y - guides.lifting.bl.y;
      expect(second / first).toBeCloseTo(1.6, 9);
      expect(lifting / first).toBeCloseTo(2.4, 9);
    });

    it(`${name}: the pages lean 12° and the lifting page turns 25° further`, () => {
      expect(lean(guides.first.bl, guides.first.tl)).toBeCloseTo(12, 9);
      expect(lean(guides.second.br, guides.second.tr)).toBeCloseTo(12, 9);
      expect(lean(guides.lifting.bl, guides.lifting.tl)).toBeCloseTo(37, 9);
    });

    it(`${name}: the lifting page breaks away and its tip is the highest point`, () => {
      expect(guides.lifting.bl.y - guides.spineTop).toBeGreaterThan(spec.gap);
      expect(guides.tip.y).toBeGreaterThan(guides.second.tl.y);
      expect(guides.tip.x).toBeGreaterThan(guides.lifting.bl.x);
    });
  }
});

describe('lockup', () => {
  it('stands the symbol on the baseline, two x-heights tall', () => {
    const box = boundsOfItems(lockupItems(LOCKUP).filter((item) => item.fill !== 'text'));
    expect(box.bottom).toBeCloseTo(0, 9);
    expect(box.top).toBeCloseTo(2 * LOCKUP.wordmark.xHeight, 9);
  });

  it('works in one color', () => {
    expect(new Set(Object.values(PALETTES.mono)).size).toBe(2);
    expect(new Set(Object.values(PALETTES.reversed)).size).toBe(2);
  });
});
