/**
 * The wordmark "larnape", drawn as outlines: a lowercase geometric sans of
 * medium weight, built from stems, circles and arches, with two marks of its own:
 * - the "l" stands a little taller and its top is cut flat on a slant, like a bookmark;
 * - the "a" has its top corner chamfered, like the folded corner of a page.
 *
 * Design units, y up, baseline at y = 0, x-height = `xHeight`.
 */
import { Shape, boundsOf, ellipseAngleAtX, ellipseAngleAtY, onEllipse, pt } from './geometry.ts';
import type { Point } from './geometry.ts';

export interface WordmarkSpec {
  readonly xHeight: number;
  /** Vertical stems. */
  readonly stem: number;
  /** Horizontal strokes: the top and bottom of bowls and arches, and the e's bar. */
  readonly thin: number;
  /** How far round shapes reach past the baseline and the x-height. */
  readonly overshoot: number;
  /** Outer width of the bowls of a, p and e. */
  readonly bowl: number;
  /** Outer width of the n; the r uses the same arch. */
  readonly arch: number;
  /** Height of the arch over its half-width (1 is a half circle). */
  readonly archRise: number;
  /** Top of the l, right corner. */
  readonly ascender: number;
  /** How much lower the l's top-left corner sits: the bookmark cut. */
  readonly bookmark: number;
  /** Bottom of the p (negative). */
  readonly descender: number;
  /** Size of the a's folded corner. */
  readonly chamfer: number;
  /** Where the r's arm ends, as an angle on the arch (90 is the top). */
  readonly rTerminal: number;
  /** Bottom of the e's bar. */
  readonly eBar: number;
  /** Where the e's lower stroke ends, as an angle on the bowl (270 is the bottom). */
  readonly eTerminal: number;
  /** Side bearings: next to a stem, next to a round side, after the r's arm. */
  readonly sides: { readonly straight: number; readonly round: number; readonly arm: number };
  /** Extra space between letters (negative is tighter). */
  readonly tracking: number;
}

type Side = 'straight' | 'round' | 'arm';

interface Glyph {
  readonly shape: Shape;
  readonly left: Side;
  readonly right: Side;
}

export interface PlacedGlyph {
  readonly char: string;
  readonly shape: Shape;
  /** Where the glyph's own x = 0 sits in the word. */
  readonly x: number;
}

export function buildWordmark(spec: WordmarkSpec, text = 'larnape'): PlacedGlyph[] {
  const glyphs: Record<string, () => Glyph> = {
    l: () => letterL(spec),
    a: () => letterA(spec),
    r: () => letterR(spec),
    n: () => letterN(spec),
    p: () => letterP(spec),
    e: () => letterE(spec),
  };
  const placed: PlacedGlyph[] = [];
  let x = 0;
  let previous: { right: Side; ink: number } | undefined;
  for (const char of text) {
    const make = glyphs[char];
    if (!make) throw new Error(`No outline for "${char}".`);
    const glyph = make();
    const box = boundsOf([glyph.shape]);
    if (previous) {
      x = previous.ink + spec.sides[previous.right] + spec.sides[glyph.left] + spec.tracking;
    }
    const origin = x - box.left;
    placed.push({ char, shape: glyph.shape, x: origin });
    previous = { right: glyph.right, ink: origin + box.right };
  }
  return placed;
}

function letterL(s: WordmarkSpec): Glyph {
  return {
    shape: new Shape().polygon([
      pt(0, 0),
      pt(s.stem, 0),
      pt(s.stem, s.ascender),
      pt(0, s.ascender - s.bookmark),
    ]),
    left: 'straight',
    right: 'straight',
  };
}

function bowl(s: WordmarkSpec) {
  const rx = s.bowl / 2;
  const ry = s.xHeight / 2 + s.overshoot;
  // Curves are a touch heavier than stems at their sides, so they look the same weight.
  return { c: pt(rx, s.xHeight / 2), rx, ry, irx: rx - s.stem * 1.04, iry: ry - s.thin };
}

function letterA(s: WordmarkSpec): Glyph {
  const { c, rx, ry, irx, iry } = bowl(s);
  const right = 2 * rx;
  const stemLeft = right - s.stem;
  const top = ellipseAngleAtX(c, rx, stemLeft, true);
  const bottom = ellipseAngleAtX(c, rx, stemLeft, false);
  const shape = new Shape()
    .moveTo(pt(right, 0))
    .lineTo(pt(right, s.xHeight - s.chamfer))
    .lineTo(pt(right - s.chamfer, s.xHeight))
    .lineTo(pt(stemLeft, s.xHeight))
    .lineTo(onEllipse(c, rx, ry, top))
    .arc(c, rx, ry, top, bottom)
    .lineTo(pt(stemLeft, 0))
    .close();
  hole(shape, c, irx, iry);
  return { shape, left: 'round', right: 'straight' };
}

function letterP(s: WordmarkSpec): Glyph {
  const { c, rx, ry, irx, iry } = bowl(s);
  const lower = ellipseAngleAtX(c, rx, s.stem, false);
  const upper = ellipseAngleAtX(c, rx, s.stem, true) + 360;
  const shape = new Shape()
    .moveTo(pt(0, s.descender))
    .lineTo(pt(s.stem, s.descender))
    .lineTo(onEllipse(c, rx, ry, lower))
    .arc(c, rx, ry, lower, upper)
    .lineTo(pt(s.stem, s.xHeight))
    .lineTo(pt(0, s.xHeight))
    .close();
  hole(shape, c, irx, iry);
  return { shape, left: 'straight', right: 'round' };
}

function arch(s: WordmarkSpec) {
  const rx = s.arch / 2;
  const ry = rx * s.archRise;
  return { c: pt(rx, s.xHeight + s.overshoot - ry), rx, ry, irx: rx - s.stem, iry: ry - s.thin };
}

function letterN(s: WordmarkSpec): Glyph {
  const { c, rx, ry, irx, iry } = arch(s);
  const width = s.arch;
  const notch = ellipseAngleAtX(c, rx, s.stem, true);
  const shape = new Shape()
    .moveTo(pt(0, 0))
    .lineTo(pt(s.stem, 0))
    .lineTo(pt(s.stem, c.y))
    .arc(c, irx, iry, 180, 0)
    .lineTo(pt(width - s.stem, 0))
    .lineTo(pt(width, 0))
    .lineTo(pt(width, c.y))
    .arc(c, rx, ry, 0, notch)
    .lineTo(pt(s.stem, s.xHeight))
    .lineTo(pt(0, s.xHeight))
    .close();
  return { shape, left: 'straight', right: 'straight' };
}

function letterR(s: WordmarkSpec): Glyph {
  const { c, rx, ry, irx, iry } = arch(s);
  const notch = ellipseAngleAtX(c, rx, s.stem, true);
  const shape = new Shape()
    .moveTo(pt(0, 0))
    .lineTo(pt(s.stem, 0))
    .lineTo(pt(s.stem, c.y))
    .arc(c, irx, iry, 180, s.rTerminal)
    .lineTo(onEllipse(c, rx, ry, s.rTerminal))
    .arc(c, rx, ry, s.rTerminal, notch)
    .lineTo(pt(s.stem, s.xHeight))
    .lineTo(pt(0, s.xHeight))
    .close();
  return { shape, left: 'straight', right: 'arm' };
}

function letterE(s: WordmarkSpec): Glyph {
  const { c, rx, ry, irx, iry } = bowl(s);
  const barTop = s.eBar + s.thin;
  const start = ellipseAngleAtY(c, ry, s.eBar, true);
  const innerLeft = ellipseAngleAtY(c, iry, s.eBar, false);
  const eyeRight = ellipseAngleAtY(c, iry, barTop, true);
  const shape = new Shape()
    .moveTo(onEllipse(c, rx, ry, start))
    .arc(c, rx, ry, start, s.eTerminal)
    .lineTo(onEllipse(c, irx, iry, s.eTerminal))
    .arc(c, irx, iry, s.eTerminal, innerLeft)
    .close()
    // The eye, above the bar.
    .moveTo(onEllipse(c, irx, iry, eyeRight))
    .lineTo(onEllipse(c, irx, iry, 180 - eyeRight))
    .arc(c, irx, iry, 180 - eyeRight, eyeRight)
    .close();
  return { shape, left: 'round', right: 'round' };
}

/** A counter: the inner ellipse, drawn clockwise so it cuts through the letter. */
function hole(shape: Shape, c: Point, rx: number, ry: number): void {
  shape
    .moveTo(onEllipse(c, rx, ry, 0))
    .arc(c, rx, ry, 0, -360)
    .close();
}
