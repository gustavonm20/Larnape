/**
 * A small 2D toolkit for the logo: points, rotations, line intersections and
 * SVG path output. Shapes are drawn in design units with the y axis pointing up,
 * as on paper; `toSvgPath` flips them into SVG's y-down space.
 */

export interface Point {
  readonly x: number;
  readonly y: number;
}

export const pt = (x: number, y: number): Point => ({ x, y });
export const add = (a: Point, b: Point): Point => pt(a.x + b.x, a.y + b.y);
export const sub = (a: Point, b: Point): Point => pt(a.x - b.x, a.y - b.y);
export const scale = (a: Point, k: number): Point => pt(a.x * k, a.y * k);
export const lerp = (a: Point, b: Point, t: number): Point =>
  pt(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t);
export const length = (a: Point): number => Math.hypot(a.x, a.y);
export const unit = (a: Point): Point => scale(a, 1 / length(a));
/** The normal on the left of a direction (counterclockwise quarter turn). */
export const leftNormal = (a: Point): Point => pt(-a.y, a.x);

export const rad = (degrees: number): number => (degrees * Math.PI) / 180;
export const deg = (radians: number): number => (radians * 180) / Math.PI;

/** Unit direction of a line that leans `degrees` to the right of vertical. */
export const leaning = (degrees: number): Point =>
  pt(Math.sin(rad(degrees)), Math.cos(rad(degrees)));

/** Rotates `p` clockwise by `degrees` around `pivot` (y up). */
export function rotateCw(p: Point, degrees: number, pivot: Point = pt(0, 0)): Point {
  const a = rad(degrees);
  const d = sub(p, pivot);
  return pt(
    pivot.x + d.x * Math.cos(a) + d.y * Math.sin(a),
    pivot.y - d.x * Math.sin(a) + d.y * Math.cos(a),
  );
}

/** Where the infinite line through a1 and a2 meets the one through b1 and b2. */
export function intersect(a1: Point, a2: Point, b1: Point, b2: Point): Point {
  const r = sub(a2, a1);
  const s = sub(b2, b1);
  const denominator = r.x * s.y - r.y * s.x;
  if (Math.abs(denominator) < 1e-12) throw new Error('Parallel lines do not meet.');
  const t = ((b1.x - a1.x) * s.y - (b1.y - a1.y) * s.x) / denominator;
  return add(a1, scale(r, t));
}

/** A point on an axis-aligned ellipse at the parametric angle `degrees`. */
export const onEllipse = (c: Point, rx: number, ry: number, degrees: number): Point =>
  pt(c.x + rx * Math.cos(rad(degrees)), c.y + ry * Math.sin(rad(degrees)));

/** Parametric angle where an ellipse crosses the vertical line `x`: upper half 0–180, lower 180–360. */
export function ellipseAngleAtX(c: Point, rx: number, x: number, upper: boolean): number {
  const a = deg(Math.acos(clamp((x - c.x) / rx)));
  return upper ? a : 360 - a;
}

/** Parametric angle where an ellipse crosses the horizontal line `y`: right half −90–90, left 90–270. */
export function ellipseAngleAtY(c: Point, ry: number, y: number, right: boolean): number {
  const a = deg(Math.asin(clamp((y - c.y) / ry)));
  return right ? a : 180 - a;
}

const clamp = (v: number): number => Math.min(1, Math.max(-1, v));

type Command =
  | { readonly op: 'M' | 'L'; readonly to: Point }
  | {
      readonly op: 'A';
      readonly to: Point;
      readonly center: Point;
      readonly rx: number;
      readonly ry: number;
      readonly from: number;
      readonly until: number;
    }
  | { readonly op: 'Z' };

/** One or more closed contours. Filled with the nonzero rule, holes run the other way. */
export class Shape {
  readonly commands: Command[] = [];

  moveTo(p: Point): this {
    this.commands.push({ op: 'M', to: p });
    return this;
  }

  lineTo(p: Point): this {
    this.commands.push({ op: 'L', to: p });
    return this;
  }

  /**
   * Follows an axis-aligned ellipse from the parametric angle `from` to `until`
   * (counterclockwise when `until` is larger). The pen must already be on the ellipse at `from`.
   */
  arc(center: Point, rx: number, ry: number, from: number, until: number): this {
    const steps = Math.max(1, Math.ceil(Math.abs(until - from) / 90 - 1e-9));
    for (let i = 1; i <= steps; i++) {
      const a0 = from + ((until - from) * (i - 1)) / steps;
      const a1 = from + ((until - from) * i) / steps;
      this.commands.push({
        op: 'A',
        to: onEllipse(center, rx, ry, a1),
        center,
        rx,
        ry,
        from: a0,
        until: a1,
      });
    }
    return this;
  }

  polygon(points: readonly Point[]): this {
    points.forEach((p, i) => (i === 0 ? this.moveTo(p) : this.lineTo(p)));
    return this.close();
  }

  close(): this {
    this.commands.push({ op: 'Z' });
    return this;
  }

  /** Each contour as a polygon, with points along the arcs. */
  contours(): Point[][] {
    const contours: Point[][] = [];
    let current: Point[] = [];
    for (const c of this.commands) {
      if (c.op === 'Z') {
        contours.push(current);
        current = [];
      } else if (c.op === 'A') {
        for (let i = 1; i <= 24; i++) {
          current.push(onEllipse(c.center, c.rx, c.ry, c.from + ((c.until - c.from) * i) / 24));
        }
      } else current.push(c.to);
    }
    if (current.length > 0) contours.push(current);
    return contours;
  }

  /** Every corner, plus points along the arcs: enough for a tight bounding box. */
  samples(): Point[] {
    return this.contours().flat();
  }
}

/**
 * Area and center of mass of contours filled with the nonzero rule, holes running
 * the other way (they subtract). Overlapping contours would count twice.
 */
export function massOf(contours: readonly (readonly Point[])[]): { area: number; center: Point } {
  let area = 0;
  let cx = 0;
  let cy = 0;
  for (const polygon of contours) {
    polygon.forEach((a, i) => {
      const b = polygon[(i + 1) % polygon.length] ?? a;
      const cross = a.x * b.y - b.x * a.y;
      area += cross / 2;
      cx += ((a.x + b.x) * cross) / 6;
      cy += ((a.y + b.y) * cross) / 6;
    });
  }
  return { area, center: pt(cx / area, cy / area) };
}

export interface Box {
  readonly left: number;
  readonly right: number;
  readonly bottom: number;
  readonly top: number;
}

export function boundsOf(shapes: readonly Shape[]): Box {
  const points = shapes.flatMap((s) => s.samples());
  return {
    left: Math.min(...points.map((p) => p.x)),
    right: Math.max(...points.map((p) => p.x)),
    bottom: Math.min(...points.map((p) => p.y)),
    top: Math.max(...points.map((p) => p.y)),
  };
}

/** Where design point (0, 0) lands in the SVG, and how many SVG units one design unit takes. */
export interface Placement {
  readonly x: number;
  readonly y: number;
  readonly scale: number;
}

/** Numbers with at most two decimals and no trailing zeros. */
export function num(n: number): string {
  const rounded = Math.round(n * 100) / 100;
  return Object.is(rounded, -0) ? '0' : String(rounded);
}

export function toSvgPath(shape: Shape, at: Placement): string {
  const map = (p: Point): string => `${num(at.x + p.x * at.scale)} ${num(at.y - p.y * at.scale)}`;
  return shape.commands
    .map((c) => {
      switch (c.op) {
        case 'M':
          return `M${map(c.to)}`;
        case 'L':
          return `L${map(c.to)}`;
        case 'A':
          // Counterclockwise with y up is counterclockwise on screen too: sweep flag 0.
          return `A${num(c.rx * at.scale)} ${num(c.ry * at.scale)} 0 0 ${c.until > c.from ? 0 : 1} ${map(c.to)}`;
        case 'Z':
          return 'Z';
      }
    })
    .join('');
}
