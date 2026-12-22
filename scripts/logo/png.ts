/**
 * A tiny rasterizer for the app icons (Android asks for PNG at 192 and 512 px).
 * The logo is only flat shapes, so filling polygons with the nonzero rule and
 * averaging 4 × 4 samples per pixel is enough, with no image library.
 */
import { deflateSync } from 'node:zlib';
import { boundsOfItems, massOfItems } from './compose.ts';
import type { Item, Palette } from './compose.ts';
import type { Point } from './geometry.ts';

const SAMPLES = 4;

const rgb = (hex: string): [number, number, number] => [
  parseInt(hex.slice(1, 3), 16),
  parseInt(hex.slice(3, 5), 16),
  parseInt(hex.slice(5, 7), 16),
];

/** For one horizontal line, the stretches of x inside the contours (nonzero rule). */
function spans(contours: readonly (readonly Point[])[], y: number): Array<[number, number]> {
  const crossings: Array<{ x: number; turn: number }> = [];
  for (const polygon of contours) {
    polygon.forEach((a, i) => {
      const b = polygon[(i + 1) % polygon.length] ?? a;
      if (a.y <= y === b.y <= y) return;
      crossings.push({
        x: a.x + ((y - a.y) * (b.x - a.x)) / (b.y - a.y),
        turn: b.y > a.y ? 1 : -1,
      });
    });
  }
  crossings.sort((p, q) => p.x - q.x);
  const out: Array<[number, number]> = [];
  let winding = 0;
  let start = 0;
  for (const { x, turn } of crossings) {
    if (winding === 0) start = x;
    winding += turn;
    if (winding === 0) out.push([start, x]);
  }
  return out;
}

/** The symbol centered by its visual weight on a square of the background color, as a PNG. */
export function iconPng(
  items: readonly Item[],
  palette: Palette & { background: string },
  size: number,
  /** Width of the symbol as a share of the square. */
  fill: number,
): Buffer {
  const box = boundsOfItems(items);
  const mass = massOfItems(items).center;
  const s = (size * fill) / (box.right - box.left);
  // Halfway between the box and the weight, like larnape-icon.svg.
  const cx = ((box.left + box.right) / 2 + mass.x) / 2;
  const cy = ((box.bottom + box.top) / 2 + mass.y) / 2;
  const place = (item: Item, p: Point): Point => ({
    x: size / 2 + (item.dx + p.x * item.k - cx) * s,
    y: size / 2 - (item.dy + p.y * item.k - cy) * s,
  });

  const background = rgb(palette.background);
  const sums = new Float64Array(size * size * 3);
  const layers = items.map((item) => ({
    color: rgb(palette[item.fill]),
    contours: item.shape.contours().map((c) => c.map((p) => place(item, p))),
  }));

  for (let row = 0; row < size * SAMPLES; row++) {
    const y = (row + 0.5) / SAMPLES;
    const line = new Uint8Array(size * SAMPLES); // 0 is the background, n is layer n - 1
    layers.forEach(({ contours }, n) => {
      for (const [from, to] of spans(contours, y)) {
        const first = Math.max(0, Math.ceil(from * SAMPLES - 0.5));
        const last = Math.min(line.length - 1, Math.ceil(to * SAMPLES - 0.5) - 1);
        for (let i = first; i <= last; i++) line[i] = n + 1;
      }
    });
    const pixelRow = Math.floor(row / SAMPLES);
    line.forEach((n, i) => {
      const color = n === 0 ? background : layers[n - 1]!.color;
      const at = (pixelRow * size + Math.floor(i / SAMPLES)) * 3;
      for (let c = 0; c < 3; c++) sums[at + c]! += color[c]!;
    });
  }

  const raw = Buffer.alloc((size * 3 + 1) * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size * 3; x++) {
      raw[y * (size * 3 + 1) + 1 + x] = Math.round(sums[y * size * 3 + x]! / SAMPLES ** 2);
    }
  }
  return encodePng(size, raw);
}

function crc32(data: Buffer): number {
  let crc = 0xffffffff;
  for (const byte of data) {
    crc ^= byte;
    for (let k = 0; k < 8; k++) crc = crc & 1 ? (crc >>> 1) ^ 0xedb88320 : crc >>> 1;
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function chunk(type: string, data: Buffer): Buffer {
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data]);
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body));
  return Buffer.concat([length, body, crc]);
}

/** An 8-bit RGB PNG from rows that already start with their filter byte (0). */
function encodePng(size: number, raw: Buffer): Buffer {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(size, 0);
  header.writeUInt32BE(size, 4);
  header.set([8, 2, 0, 0, 0], 8);
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', header),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}
