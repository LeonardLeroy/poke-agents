/** Pixel drawing helpers, palette and seeded randomness for the procedural art. */

export const C = {
  ink: '#14111f',
  ink2: '#241f36',
  shade: '#3a3352',
  // warm woods
  w0: '#2b1a14', w1: '#4a2c1f', w2: '#6b3f26', w3: '#8f5a33', w4: '#b47b45', w5: '#d6a26a', w6: '#f0cf9a',
  // lab floor tiles
  t0: '#5d6680', t1: '#7d88a3', t2: '#a2adc4', t3: '#c7d0e0', t4: '#e4e9f2',
  // wallpaper
  wa0: '#1d2b40', wa1: '#2a3e5c', wa2: '#36517a', wa3: '#4b6c99', wa4: '#6f93bd',
  // wainscot
  wc0: '#323d33', wc1: '#4d5d47', wc2: '#6e8261', wc3: '#94a882', wc4: '#bfd0a8',
  // metals
  m0: '#1a1d26', m1: '#2e3443', m2: '#485166', m3: '#6a7590', m4: '#949fb6', m5: '#c6cedc', m6: '#eef2f8',
  // screens
  s0: '#08171b', s1: '#0f2d33', s2: '#16545a', s3: '#249c8a', s4: '#4fe6c0', s5: '#c0fff0',
  // reds
  r0: '#3f101b', r1: '#6e1a29', r2: '#a82a36', r3: '#da4545', r4: '#ff8475',
  // yellows
  y0: '#5c3f0e', y1: '#9a6a19', y2: '#d99c2b', y3: '#ffcf4d', y4: '#fff1a6',
  // greens
  g0: '#112a1b', g1: '#1b4628', g2: '#2a6a34', g3: '#45943f', g4: '#76c256', g5: '#b4e27a',
  // blues
  b0: '#11244a', b1: '#1b3f7d', b2: '#2b68bb', b3: '#559ce6', b4: '#a1d2ff',
  // purples and pinks
  p0: '#2a1842', p1: '#4a2870', p2: '#7743a6', p3: '#ad6dd4', pk: '#ff8cc6', pk2: '#ffc2e0',
  // paper
  pa0: '#a99c7e', pa1: '#d4c8a8', pa2: '#efe6cc', pa3: '#fffbef',
  white: '#ffffff',
} as const;

export type Color = string;

/** Deterministic PRNG (mulberry32). */
export function rng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const pick = <T>(r: () => number, list: readonly T[]): T => list[Math.floor(r() * list.length)]!;

/** Ordered dithering thresholds from 0 to 15 (4 × 4 Bayer matrix), indexed by `(y % 4) * 4 + x % 4`. */
export const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5] as const;

export function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}

export function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  ctx.imageSmoothingEnabled = false;
  return [c, ctx];
}

/** Integer-coordinate pixel painter. */
export class Pix {
  readonly ctx: CanvasRenderingContext2D;
  constructor(ctx: CanvasRenderingContext2D) {
    this.ctx = ctx;
  }
  rect(x: number, y: number, w: number, h: number, c: Color): void {
    if (w <= 0 || h <= 0) return;
    this.ctx.fillStyle = c;
    this.ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  }
  px(x: number, y: number, c: Color): void {
    this.rect(x, y, 1, 1, c);
  }
  h(x: number, y: number, w: number, c: Color): void {
    this.rect(x, y, w, 1, c);
  }
  v(x: number, y: number, h: number, c: Color): void {
    this.rect(x, y, 1, h, c);
  }
  /** Filled box with a 1px outline. */
  box(x: number, y: number, w: number, h: number, fill: Color, line: Color = C.ink): void {
    this.rect(x, y, w, h, line);
    this.rect(x + 1, y + 1, w - 2, h - 2, fill);
  }
  frame(x: number, y: number, w: number, h: number, c: Color): void {
    this.h(x, y, w, c);
    this.h(x, y + h - 1, w, c);
    this.v(x, y, h, c);
    this.v(x + w - 1, y, h, c);
  }
  /** Checkerboard dithering of one color over an area. */
  dither(x: number, y: number, w: number, h: number, c: Color, phase = 0): void {
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if ((i + j + phase) % 2 === 0) this.px(x + i, y + j, c);
  }
  ellipse(cx: number, cy: number, rx: number, ry: number, c: Color): void {
    for (let j = -ry; j <= ry; j++) {
      const half = Math.round(rx * Math.sqrt(Math.max(0, 1 - (j * j) / (ry * ry + 0.25))));
      this.h(cx - half, cy + j, half * 2 + 1, c);
    }
  }
  line(x0: number, y0: number, x1: number, y1: number, c: Color): void {
    let [x, y] = [Math.round(x0), Math.round(y0)];
    const [tx, ty] = [Math.round(x1), Math.round(y1)];
    const dx = Math.abs(tx - x);
    const dy = -Math.abs(ty - y);
    const sx = x < tx ? 1 : -1;
    const sy = y < ty ? 1 : -1;
    let err = dx + dy;
    for (;;) {
      this.px(x, y, c);
      if (x === tx && y === ty) return;
      const e2 = 2 * err;
      if (e2 >= dy) {
        err += dy;
        x += sx;
      }
      if (e2 <= dx) {
        err += dx;
        y += sy;
      }
    }
  }
  /** Draws a palette-indexed bitmap: one string per row, '.' is transparent. */
  map(x: number, y: number, rows: readonly string[], palette: Record<string, Color>): void {
    rows.forEach((row, j) => {
      for (let i = 0; i < row.length; i++) {
        const c = palette[row[i]!];
        if (c) this.px(x + i, y + j, c);
      }
    });
  }
}
