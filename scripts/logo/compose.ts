/**
 * Puts the symbol and the wordmark together and writes SVG documents:
 * the 1:1 logo, the horizontal lockup, the symbol alone and the small icon.
 */
import { boundsOf, massOf, num, toSvgPath } from './geometry.ts';
import type { Box, Point, Shape } from './geometry.ts';
import { buildSymbol } from './symbol.ts';
import type { SymbolSpec, Tone } from './symbol.ts';
import { buildWordmark } from './wordmark.ts';
import type { WordmarkSpec } from './wordmark.ts';

/** The brand colors, exactly as specified. */
export const BRAND = {
  ink: '#0F1B33',
  blue: '#2E6BFF',
  amber: '#FFAE34',
  paper: '#F7F4EE',
} as const;

export type Fill = Tone | 'text';

export interface Palette {
  readonly ink: string;
  readonly blue: string;
  readonly amber: string;
  readonly text: string;
  /** Solid background; leave it out for a transparent file. */
  readonly background?: string;
}

export const PALETTES = {
  /** Full color on paper. */
  color: {
    ink: BRAND.ink,
    blue: BRAND.blue,
    amber: BRAND.amber,
    text: BRAND.ink,
    background: BRAND.paper,
  },
  /** Full color on ink: the ink parts turn to paper. */
  dark: {
    ink: BRAND.paper,
    blue: BRAND.blue,
    amber: BRAND.amber,
    text: BRAND.paper,
    background: BRAND.ink,
  },
  /** One color, ink on paper. */
  mono: {
    ink: BRAND.ink,
    blue: BRAND.ink,
    amber: BRAND.ink,
    text: BRAND.ink,
    background: BRAND.paper,
  },
  /** One color, paper on ink. */
  reversed: {
    ink: BRAND.paper,
    blue: BRAND.paper,
    amber: BRAND.paper,
    text: BRAND.paper,
    background: BRAND.ink,
  },
} as const satisfies Record<string, Palette>;

export interface LockupSpec {
  readonly symbol: SymbolSpec;
  readonly wordmark: WordmarkSpec;
  /** Height of the symbol, from the spine's bottom (on the baseline) to the tip, in wordmark units. */
  readonly symbolHeight: number;
  /** Space between the symbol and the wordmark, in wordmark units. */
  readonly gap: number;
}

/** A shape and where it sits in the artwork: art = (dx, dy) + k × shape, y up. */
export interface Item {
  readonly fill: Fill;
  readonly shape: Shape;
  readonly dx: number;
  readonly dy: number;
  readonly k: number;
}

export function symbolItems(spec: SymbolSpec, k = 1): Item[] {
  return buildSymbol(spec).pieces.map((p) => ({ fill: p.tone, shape: p.shape, dx: 0, dy: 0, k }));
}

export function lockupItems(spec: LockupSpec): Item[] {
  const symbol = buildSymbol(spec.symbol);
  const box = boundsOf(symbol.pieces.map((p) => p.shape));
  // The spine's flat bottom sits on the baseline (y = 0 in both drawings).
  const k = spec.symbolHeight / box.top;
  const items: Item[] = symbol.pieces.map((p) => ({
    fill: p.tone,
    shape: p.shape,
    dx: -box.left * k,
    dy: 0,
    k,
  }));
  const wordLeft = (box.right - box.left) * k + spec.gap;
  for (const glyph of buildWordmark(spec.wordmark)) {
    items.push({ fill: 'text', shape: glyph.shape, dx: wordLeft + glyph.x, dy: 0, k: 1 });
  }
  return items;
}

export function boundsOfItems(items: readonly Item[]): Box {
  const points: Point[] = items.flatMap((item) =>
    item.shape.samples().map((p) => ({ x: item.dx + p.x * item.k, y: item.dy + p.y * item.k })),
  );
  return {
    left: Math.min(...points.map((p) => p.x)),
    right: Math.max(...points.map((p) => p.x)),
    bottom: Math.min(...points.map((p) => p.y)),
    top: Math.max(...points.map((p) => p.y)),
  };
}

export interface Canvas {
  readonly width: number;
  readonly height: number;
  /** Width the artwork should take, as a share of the canvas width. */
  readonly fill?: number;
  /** Or: height the artwork should take, as a share of the canvas height. */
  readonly fillHeight?: number;
  /** Corner radius of the background (an app-icon tile). */
  readonly radius?: number;
  /**
   * Optical centering: 0 centers the bounding box, 1 centers the visual weight
   * (the center of mass). A thin tip adds to the box but hardly to the weight.
   */
  readonly optical?: number;
  /** Colors to switch to when the system is in dark mode (for a transparent favicon). */
  readonly darkMode?: Partial<Record<Fill, string>>;
  /** Put the baseline on a whole canvas unit, so level edges stay crisp at small sizes. */
  readonly snap?: boolean;
}

/** Visual weight of the artwork: its filled area and where it balances. */
export function massOfItems(items: readonly Item[]): { area: number; center: Point } {
  let area = 0;
  let cx = 0;
  let cy = 0;
  for (const item of items) {
    const m = massOf(item.shape.contours());
    const a = m.area * item.k * item.k;
    area += a;
    cx += (item.dx + m.center.x * item.k) * a;
    cy += (item.dy + m.center.y * item.k) * a;
  }
  return { area, center: { x: cx / area, y: cy / area } };
}

/** Fits the artwork in the canvas, centered, and returns the SVG elements, one path per color. */
export function render(items: readonly Item[], canvas: Canvas, palette: Palette): string[] {
  const box = boundsOfItems(items);
  const artWidth = box.right - box.left;
  const artHeight = box.top - box.bottom;
  const s = Math.min(
    canvas.fill ? (canvas.width * canvas.fill) / artWidth : Infinity,
    canvas.fillHeight ? (canvas.height * canvas.fillHeight) / artHeight : Infinity,
  );
  const optical = canvas.optical ?? 0;
  const mass = optical > 0 ? massOfItems(items).center : { x: 0, y: 0 };
  const shiftX = optical * (mass.x - (box.left + box.right) / 2);
  const shiftY = optical * (mass.y - (box.bottom + box.top) / 2);
  // Optical shifts never push the artwork off the canvas.
  const keepIn = (start: number, size: number, room: number): number =>
    Math.min(Math.max(start, 0), Math.max(room - size, 0));
  const left = keepIn((canvas.width - artWidth * s) / 2 - shiftX * s, artWidth * s, canvas.width);
  const top = keepIn(
    (canvas.height - artHeight * s) / 2 + shiftY * s,
    artHeight * s,
    canvas.height,
  );
  const originX = left - box.left * s;
  const centeredY = top + box.top * s;
  const originY = canvas.snap ? Math.round(centeredY) : centeredY;

  const byColor = new Map<string, { paths: string[]; dark?: string }>();
  for (const item of items) {
    const color = palette[item.fill];
    const d = toSvgPath(item.shape, {
      x: originX + item.dx * s,
      y: originY - item.dy * s,
      scale: item.k * s,
    });
    const group = byColor.get(color) ?? { paths: [] };
    group.paths.push(d);
    group.dark ??= canvas.darkMode?.[item.fill];
    byColor.set(color, group);
  }

  const lines: string[] = [];
  const darkRules = [...byColor.values()]
    .map((group, i) => (group.dark ? `.c${i}{fill:${group.dark}}` : ''))
    .join('');
  if (darkRules) lines.push(`<style>@media (prefers-color-scheme:dark){${darkRules}}</style>`);
  if (palette.background) {
    const r = canvas.radius ? ` rx="${num(canvas.radius)}"` : '';
    lines.push(
      `<rect width="${num(canvas.width)}" height="${num(canvas.height)}"${r} fill="${palette.background}"/>`,
    );
  }
  [...byColor].forEach(([color, group], i) => {
    const css = group.dark ? ` class="c${i}"` : '';
    lines.push(`<path${css} fill="${color}" d="${group.paths.join('')}"/>`);
  });
  return lines;
}

export function svgDocument(canvas: Canvas, body: readonly string[], title: string): string {
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${num(canvas.width)} ${num(canvas.height)}" role="img" aria-label="${title}">`,
    `<title>${title}</title>`,
    ...body,
    '</svg>',
    '',
  ].join('\n');
}
