/**
 * The symbol, "Page-Step": an open book whose pages become a staircase.
 *
 * - The spine is a thick rounded bar. The first page grows out of it, so the two
 *   together make one ink shape, and the gap around the second page draws an "L"
 *   in negative space (up between the first two pages, then along the spine).
 * - Three pages lean 12° to the right, with heights in the ratio 1 : 1.6 : 2.4.
 * - Each page has a thin paper-sheet edge, cut off by a hairline.
 * - The tallest page breaks away: it turns 25° further, lifts off the spine and
 *   has its top corner folded away into a tip that points up and to the right.
 *
 * Design units, y up, spine bottom at y = 0, left end at x = 0.
 */
import {
  Shape,
  add,
  intersect,
  leaning,
  leftNormal,
  lerp,
  pt,
  rad,
  rotateCw,
  scale,
  sub,
  unit,
} from './geometry.ts';
import type { Point } from './geometry.ts';

export interface SymbolSpec {
  /** Height of the first page: the "1" of the 1 : 1.6 : 2.4 ratio. */
  readonly step: number;
  readonly ratios: readonly [number, number, number];
  /** Every page leans this many degrees to the right. */
  readonly slant: number;
  /** The lifting page turns this much further. */
  readonly turn: number;
  readonly pageWidth: number;
  /** Space between pages, measured square to the slanted sides. */
  readonly gap: number;
  /** Thickness of the spine bar. */
  readonly spine: number;
  /** Clear space between the spine and the lowest corner of the lifting page. */
  readonly lift: number;
  /** How far the spine reaches past the lifting page's lowest corner (negative stops short). */
  readonly spineReach: number;
  /** Depth of each page's paper-sheet edge; 0 draws no edge. */
  readonly edge: number;
  /** Width of the cut between a page and its sheet edge. */
  readonly hairline: number;
  /** Share of the lifting page's side that the fold takes away to make the tip (0 to 1). */
  readonly fold: number;
  /** Which top corner folds away; the other one becomes the tip. */
  readonly foldCorner: 'left' | 'right';
  /**
   * How the lifting page turns: "skew" leans its sides 25° more and keeps its top and
   * bottom level (a page hinged on the spine, seen in slight isometry); "rotate" turns
   * the whole page.
   */
  readonly turnMode: 'skew' | 'rotate';
  /** Widen the lifting page so it looks as heavy as the others (skew only). */
  readonly evenStroke: boolean;
}

export type Tone = 'ink' | 'blue' | 'amber';

export interface Piece {
  readonly tone: Tone;
  readonly shape: Shape;
}

/** Corners of a page: bottom-left, bottom-right, top-right, top-left. */
export interface Quad {
  readonly bl: Point;
  readonly br: Point;
  readonly tr: Point;
  readonly tl: Point;
}

export interface BuiltSymbol {
  readonly pieces: readonly Piece[];
  /** Construction points, for the drawing on the brand sheet. */
  readonly guides: {
    readonly spineTop: number;
    readonly first: Quad;
    readonly second: Quad;
    /** The lifting page before its corner is folded. */
    readonly lifting: Quad;
    /** The tip of the lifting page. */
    readonly tip: Point;
    /** The "L" drawn by the gap between the spine and the pages. */
    readonly letterL: readonly Point[];
  };
}

/** A page with slanted sides: its left side passes through `base`. */
interface Page {
  readonly base: Point;
  readonly width: number;
  readonly bottom: number;
  readonly top: number;
}

export function buildSymbol(spec: SymbolSpec): BuiltSymbol {
  const { slant, pageWidth: w, spine: t } = spec;
  const [r1, r2, r3] = spec.ratios;
  const tan = Math.tan(rad(slant));
  const gapX = spec.gap / Math.cos(rad(slant));
  const leftAt = (page: Page, y: number): Point => pt(page.base.x + (y - page.base.y) * tan, y);
  const rightAt = (page: Page, y: number): Point => add(leftAt(page, y), pt(page.width, 0));

  // The spine's left end is round and the first page's left side runs into it
  // as a tangent, so the corner of the ink shape is one smooth curve.
  const r = t / 2;
  const leftCenter = pt(r, r);
  const tangentAngle = 180 - slant;
  const tangent = add(leftCenter, scale(leftNormal(leaning(slant)), r));

  const first: Page = { base: tangent, width: w, bottom: t, top: t + spec.step * r1 };
  const second: Page = {
    base: pt(rightAt(first, t).x + gapX, t),
    width: w,
    bottom: t + spec.gap,
    top: t + spec.gap + spec.step * r2,
  };

  // The lifting page, drawn in its own frame, then turned and placed.
  const h3 = spec.step * r3;
  const skew = spec.turnMode === 'skew';
  const lean3 = skew ? Math.tan(rad(slant + spec.turn)) : tan;
  // Leaning further makes a page look thinner; widen it so it keeps the same weight.
  const w3 =
    skew && spec.evenStroke ? (w * Math.cos(rad(slant))) / Math.cos(rad(slant + spec.turn)) : w;
  const local = {
    bl: pt(0, 0),
    br: pt(w3, 0),
    tr: pt(w3 + h3 * lean3, h3),
    tl: pt(h3 * lean3, h3),
  };
  const turned = (p: Point): Point => (skew ? p : rotateCw(p, spec.turn, local.bl));
  // Lift it so its lowest corner clears the spine by `lift`, then slide it so its
  // nearest corner keeps the same gap from the second page as the other pages.
  const lowY = t + spec.lift - turned(local.br).y;
  const offset = pt(rightAt(second, lowY).x + gapX, lowY);
  const place = (p: Point): Point => add(turned(p), offset);

  const spineEnd = place(local.br).x + spec.spineReach;
  const rightCenter = pt(spineEnd - r, r);

  const cut = spec.edge > 0 ? spec.edge + spec.hairline : 0;
  const pieces: Piece[] = [];

  // Spine and first page: one ink shape.
  const firstBody = first.top - cut;
  pieces.push({
    tone: 'ink',
    shape: new Shape()
      .moveTo(pt(r, 0))
      .lineTo(pt(rightCenter.x, 0))
      .arc(rightCenter, r, r, -90, 90)
      .lineTo(rightAt(first, t))
      .lineTo(rightAt(first, firstBody))
      .lineTo(leftAt(first, firstBody))
      .lineTo(tangent)
      .arc(leftCenter, r, r, tangentAngle, 270)
      .close(),
  });
  if (spec.edge > 0) pieces.push({ tone: 'ink', shape: edgeOf(first, spec.edge) });

  // Second page.
  pieces.push({
    tone: 'blue',
    shape: new Shape().polygon([
      leftAt(second, second.bottom),
      rightAt(second, second.bottom),
      rightAt(second, second.top - cut),
      leftAt(second, second.top - cut),
    ]),
  });
  if (spec.edge > 0) pieces.push({ tone: 'blue', shape: edgeOf(second, spec.edge) });

  // Lifting page: one top corner is folded away, and the fold runs across the top
  // from `leftTop` to `rightTop`. The corner that stays is the tip.
  const keepRight = spec.foldCorner === 'left';
  const leftTop = keepRight ? lerp(local.tl, local.bl, spec.fold) : local.tl;
  const rightTop = keepRight ? local.tr : lerp(local.tr, local.br, spec.fold);
  const inward = scale(leftNormal(unit(sub(rightTop, leftTop))), -1);
  const foldLine = (depth: number): [Point, Point] => [
    add(leftTop, scale(inward, depth)),
    add(rightTop, scale(inward, depth)),
  ];
  const acrossLeft = (line: [Point, Point]): Point => intersect(...line, local.bl, local.tl);
  const acrossRight = (line: [Point, Point]): Point => intersect(...line, local.br, local.tr);
  if (spec.edge > 0) {
    const edgeLine = foldLine(spec.edge);
    const bodyLine = foldLine(cut);
    pieces.push({
      tone: 'amber',
      shape: new Shape().polygon(
        [local.bl, local.br, acrossRight(bodyLine), acrossLeft(bodyLine)].map(place),
      ),
    });
    pieces.push({
      tone: 'amber',
      shape: new Shape().polygon(
        [acrossLeft(edgeLine), acrossRight(edgeLine), rightTop, leftTop].map(place),
      ),
    });
  } else {
    pieces.push({
      tone: 'amber',
      shape: new Shape().polygon([local.bl, local.br, rightTop, leftTop].map(place)),
    });
  }

  const quad = (page: Page, bottom: number): Quad => ({
    bl: leftAt(page, bottom),
    br: rightAt(page, bottom),
    tr: rightAt(page, page.top),
    tl: leftAt(page, page.top),
  });
  const secondQuad = quad(second, second.bottom);
  const firstQuad = quad(first, t);
  return {
    pieces,
    guides: {
      spineTop: t,
      first: firstQuad,
      second: secondQuad,
      lifting: {
        bl: place(local.bl),
        br: place(local.br),
        tr: place(local.tr),
        tl: place(local.tl),
      },
      tip: place(keepRight ? local.tr : local.tl),
      letterL: [
        firstQuad.tr,
        firstQuad.br,
        pt(secondQuad.br.x, t),
        secondQuad.br,
        secondQuad.bl,
        leftAt(second, first.top),
      ],
    },
  };

  function edgeOf(page: Page, depth: number): Shape {
    return new Shape().polygon([
      leftAt(page, page.top - depth),
      rightAt(page, page.top - depth),
      rightAt(page, page.top),
      leftAt(page, page.top),
    ]);
  }
}
