/**
 * The construction drawing for the brand sheet: the symbol with its guides,
 * the 12° slant, the 25° turn, the 1 : 1.6 : 2.4 heights, the fold and the "L".
 */
import { BRAND } from './compose.ts';
import { add, boundsOf, leaning, lerp, num, pt, rad, scale, toSvgPath } from './geometry.ts';
import type { Point } from './geometry.ts';
import { SYMBOL } from './spec.ts';
import { buildSymbol } from './symbol.ts';

const WIDTH = 1000;
const HEIGHT = 560;
const TONES = { ink: BRAND.ink, blue: BRAND.blue, amber: BRAND.amber } as const;

export function constructionSvg(): string {
  const built = buildSymbol(SYMBOL);
  const g = built.guides;
  const box = boundsOf(built.pieces.map((p) => p.shape));
  // Room on the left for the height marks, and around the symbol for the labels.
  const s = Math.min(
    (WIDTH - 380) / (box.right - box.left),
    (HEIGHT - 150) / (box.top - box.bottom),
  );
  const ox = 290 - box.left * s;
  const oy = HEIGHT - 60 + box.bottom * s;
  const at = (p: Point): string => `${num(ox + p.x * s)} ${num(oy - p.y * s)}`;
  const px = 1 / s; // one canvas unit, in design units

  const line = (a: Point, b: Point, dashed = true): string =>
    `<path d="M${at(a)}L${at(b)}" stroke="${BRAND.ink}" stroke-opacity="${dashed ? '.4' : '.8'}" stroke-width="1.25" fill="none"${dashed ? ' stroke-dasharray="5 5"' : ''}/>`;
  const label = (p: Point, text: string, anchor: 'start' | 'middle' | 'end' = 'middle'): string =>
    `<text x="${at(p).split(' ')[0]}" y="${at(p).split(' ')[1]}" text-anchor="${anchor}" font-size="17" font-family="system-ui, sans-serif" fill="${BRAND.ink}">${text}</text>`;
  /** The point on the line through `p` leaning `degrees`, at height `y`. */
  const slantAt = (p: Point, degrees: number, y: number): Point =>
    add(p, scale(leaning(degrees), (y - p.y) / Math.cos(rad(degrees))));
  /** A height mark at `mx`, from `y0` to `y1`, with its value. */
  const heightMark = (mx: number, y0: number, y1: number, text: string): string =>
    [
      line(pt(mx, y0), pt(mx, y1), false),
      line(pt(mx - 5 * px, y0), pt(mx + 5 * px, y0), false),
      line(pt(mx - 5 * px, y1), pt(mx + 5 * px, y1), false),
      label(pt(mx - 9 * px, (y0 + y1) / 2 - 6 * px), text, 'end'),
    ].join('');
  /** An arc from straight up to `degrees` right of it, around `c`, with a label. */
  const angle = (c: Point, degrees: number, r: number, text: string): string => {
    const from = add(c, pt(0, r));
    const to = add(c, scale(leaning(degrees), r));
    return [
      line(c, add(c, pt(0, r * 1.45)), false),
      `<path d="M${at(from)}A${num(r * s)} ${num(r * s)} 0 0 1 ${at(to)}" stroke="${BRAND.ink}" stroke-width="1.25" fill="none"/>`,
      label(add(c, scale(leaning(degrees / 2), r + 10 * px)), text, 'start'),
    ].join('');
  };

  const lift = g.lifting;
  const marksX = box.left - 40 * px;
  const leaders = [g.first.tl, g.second.bl, g.second.tl, lift.bl, lift.tl];
  const pieces = built.pieces.map(
    (p) => `<path fill="${TONES[p.tone]}" d="${toSvgPath(p.shape, { x: ox, y: oy, scale: s })}"/>`,
  );
  // The corner that was folded away, drawn as a dashed outline.
  const corner =
    SYMBOL.foldCorner === 'left'
      ? [lerp(lift.tl, lift.bl, SYMBOL.fold), lift.tl, lift.tr]
      : [lift.tl, lift.tr, lerp(lift.tr, lift.br, SYMBOL.fold)];
  const top = g.letterL[0] ?? pt(0, 0);

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${WIDTH} ${HEIGHT}" role="img" aria-label="Construção do símbolo">`,
    `<rect width="${WIDTH}" height="${HEIGHT}" fill="${BRAND.paper}"/>`,
    line(pt(marksX - 80 * px, 0), pt(box.right + 30 * px, 0)),
    line(pt(marksX - 80 * px, g.spineTop), pt(box.right + 30 * px, g.spineTop)),
    ...leaders.map((p) => line(pt(marksX - 80 * px, p.y), p)),
    line(
      slantAt(g.second.bl, SYMBOL.slant, 0),
      slantAt(g.second.bl, SYMBOL.slant, g.second.tl.y + 30 * px),
    ),
    line(lift.bl, slantAt(lift.bl, SYMBOL.slant + SYMBOL.turn, lift.tl.y + 30 * px)),
    `<path d="M${corner.map(at).join('L')}" stroke="${BRAND.ink}" stroke-opacity=".55" stroke-width="1.25" stroke-dasharray="5 5" fill="none"/>`,
    ...pieces,
    `<path d="M${g.letterL.map(at).join('L')}Z" fill="${BRAND.amber}" fill-opacity=".6"/>`,
    heightMark(marksX, g.spineTop, g.first.tl.y, '1'),
    heightMark(marksX - 40 * px, g.second.bl.y, g.second.tl.y, '1,6'),
    heightMark(marksX - 80 * px, lift.bl.y, lift.tl.y, '2,4'),
    angle(g.second.bl, SYMBOL.slant, 40 * px, `${SYMBOL.slant}°`),
    angle(lift.bl, SYMBOL.slant + SYMBOL.turn, 40 * px, `${SYMBOL.slant}° + ${SYMBOL.turn}°`),
    label(add(lift.tl, pt(-8 * px, 4 * px)), 'canto dobrado', 'end'),
    label(add(top, pt(2 * px, 12 * px)), '“L”', 'start'),
    '</svg>',
  ].join('\n');
}
