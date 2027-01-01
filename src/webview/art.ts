/**
 * Original procedural pixel art for the lab: floors, walls and furniture.
 * Static pieces render once into canvases; animated details are drawn every frame.
 */
import type { Weather } from '../core/weather.ts';
import { BAYER, C, hash, makeCanvas, pick, Pix, rng } from './pix.ts';

export function sprite(w: number, h: number, draw: (p: Pix) => void): HTMLCanvasElement {
  const [canvas, ctx] = makeCanvas(w, h);
  draw(new Pix(ctx));
  return canvas;
}

/** Smooth value noise on a coarse random grid, values in [0, 1]. */
function noise(seed: number, cells: number): (x: number, y: number) => number {
  const r = rng(seed);
  const grid = Array.from({ length: (cells + 2) * (cells + 2) }, () => r());
  const at = (i: number, j: number) => grid[j * (cells + 2) + i]!;
  const s = (t: number) => t * t * (3 - 2 * t);
  return (x, y) => {
    const gx = x * cells;
    const gy = y * cells;
    const i = Math.floor(gx);
    const j = Math.floor(gy);
    const fx = s(gx - i);
    const fy = s(gy - j);
    const top = at(i, j) * (1 - fx) + at(i + 1, j) * fx;
    const bottom = at(i, j + 1) * (1 - fx) + at(i + 1, j + 1) * fx;
    return top * (1 - fy) + bottom * fy;
  };
}

// ---------------------------------------------------------------- floors and walls

export function woodFloor(p: Pix, x0: number, y0: number, w: number, h: number, seed: number): void {
  const r = rng(seed);
  for (let y = y0; y < y0 + h; y += 4) {
    let x = x0 - Math.floor(r() * 24);
    while (x < x0 + w) {
      const len = 18 + Math.floor(r() * 30);
      const tone = r();
      const [hi, base, grain] = tone < 0.25 ? [C.w5, C.w4, C.w3] : tone < 0.6 ? [C.w4, C.w3, C.w2] : [C.w4, '#835231', C.w2];
      const xs = Math.max(x, x0);
      const xe = Math.min(x + len, x0 + w);
      p.h(xs, y, xe - xs, hi);
      p.rect(xs, y + 1, xe - xs, 2, base);
      p.h(xs, y + 3, xe - xs, C.w1);
      for (let i = 0; i < len / 7; i++) {
        const gx = Math.max(xs, x + Math.floor(r() * len));
        p.h(gx, y + 1 + Math.floor(r() * 2), Math.min(2 + Math.floor(r() * 4), xe - gx), grain);
      }
      if (r() < 0.12) {
        const kx = x + 3 + Math.floor(r() * (len - 6));
        if (kx >= xs && kx + 1 < xe) {
          p.px(kx, y + 1, C.w1);
          p.px(kx + 1, y + 2, grain);
        }
      }
      if (x + len < x0 + w && x + len >= x0) p.v(x + len, y, 4, C.w1);
      x += len + 1;
    }
  }
}

export function labFloor(p: Pix, x0: number, y0: number, w: number, h: number, seed: number): void {
  const r = rng(seed);
  for (let ty = 0; ty < h; ty += 16) {
    for (let tx = 0; tx < w; tx += 16) {
      const x = x0 + tx;
      const y = y0 + ty;
      p.rect(x, y, 16, 16, ((tx + ty) / 16) % 2 ? '#99a4bd' : C.t2);
      p.h(x, y, 16, C.t0);
      p.v(x, y, 16, C.t0);
      p.h(x + 1, y + 1, 15, C.t3);
      p.v(x + 1, y + 1, 15, C.t3);
      p.h(x + 1, y + 15, 15, C.t1);
      p.v(x + 15, y + 1, 14, C.t1);
      for (let i = 0; i < 3; i++) p.px(x + 3 + Math.floor(r() * 11), y + 3 + Math.floor(r() * 11), r() < 0.5 ? C.t1 : C.t3);
      if (r() < 0.2) {
        p.h(x + 3, y + 3, 3, C.t4);
        p.px(x + 3, y + 4, C.t4);
      }
    }
  }
}

/** Anti-static matting, faintly ribbed. */
export function matFloor(p: Pix, x0: number, y0: number, w: number, h: number): void {
  p.rect(x0, y0, w, h, '#6c7794');
  for (let y = y0 + 1; y < y0 + h; y += 3) p.h(x0, y, w, '#66708c');
}

/** Blue carpet with a purple lattice, like the lounge rug. */
export function carpetFloor(p: Pix, x0: number, y0: number, w: number, h: number): void {
  p.rect(x0, y0, w, h, C.b1);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) if ((i + j) % 10 === 0 || (i - j + 1000) % 10 === 0) p.px(x0 + i, y0 + j, C.p1);
}

/** Rush mats two tiles long laid like bricks, the weave running along them. */
export function tatamiFloor(p: Pix, x0: number, y0: number, w: number, h: number, seed: number): void {
  const r = rng(seed);
  p.rect(x0, y0, w, h, '#cbc28a');
  for (let y = y0 + 1; y < y0 + h; y += 2) p.h(x0, y, w, '#b7ad74');
  for (let i = 0; i < (w * h) / 40; i++) p.px(x0 + Math.floor(r() * w), y0 + Math.floor(r() * h), '#ddd5a2');
  for (let y = y0; y < y0 + h; y += 16) {
    p.h(x0, y + 15, w, '#8f8655');
    for (let x = x0 + (((y - y0) / 16) % 2) * 16; x < x0 + w; x += 32) p.v(x, y, 15, '#8f8655');
  }
}

/** Rim colors of a mat, a carpet and tatami laid over whole tiles, from their edge inward. */
export const MAT_RIM = [C.t0, '#6c7794', C.t1] as const;
export const CARPET_RIM = [C.ink, C.r1, C.r1, C.y2, C.r1] as const;
export const TATAMI_RIM = [C.ink, C.g2, C.g2, C.g1] as const;

/**
 * The rim of a covering on one square tile; `open(dx, dy)` tells which neighbours it does not cover. Each pixel takes
 * the color of its distance to the nearest open neighbour, diagonals included, so rims turn corners cleanly.
 */
export function rim(p: Pix, x: number, y: number, s: number, colors: readonly string[], open: (dx: number, dy: number) => boolean): void {
  const e = s - 1;
  // the inner rings first, so the outer ones win where two sides meet
  for (let d = Math.min(colors.length, s) - 1; d >= 0; d--) {
    const c = colors[d]!;
    if (open(-1, 0)) p.v(x + d, y, s, c);
    if (open(1, 0)) p.v(x + e - d, y, s, c);
    if (open(0, -1)) p.h(x, y + d, s, c);
    if (open(0, 1)) p.h(x, y + e - d, s, c);
    for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) {
      // an inner corner: only the diagonal neighbour is open
      if (open(dx, 0) || open(0, dy) || !open(dx, dy)) continue;
      const cx = dx < 0 ? x + d : x + e - d;
      const cy = dy < 0 ? y + d : y + e - d;
      p.v(cx, dy < 0 ? y : cy, d + 1, c);
      p.h(dx < 0 ? x : cx, cy, d + 1, c);
    }
  }
}

export function wall(p: Pix, w: number): void {
  p.rect(0, 0, w, 3, C.ink2);
  p.h(0, 3, w, C.wa0);
  p.rect(0, 4, w, 16, C.wa2);
  for (let x = 0; x < w; x += 8) {
    p.v(x, 4, 16, C.wa1);
    p.v(x + 4, 4, 16, '#3f5c87');
  }
  for (let y = 7; y < 19; y += 6) {
    for (let x = 2; x < w; x += 8) {
      p.px(x, y, C.wa3);
      p.px(x - 1, y + 1, C.wa3);
      p.px(x + 1, y + 1, C.wa3);
      p.px(x, y + 2, C.wa3);
    }
  }
  p.h(0, 19, w, C.wa1);
  p.h(0, 20, w, C.w5);
  p.h(0, 21, w, C.w3);
  p.h(0, 22, w, C.w1);
  p.rect(0, 23, w, 7, C.wc2);
  for (let x = 0; x < w; x += 20) {
    p.h(x + 2, 24, 16, C.wc3);
    p.v(x + 2, 24, 5, C.wc3);
    p.h(x + 3, 28, 15, C.wc1);
    p.v(x + 17, 25, 4, C.wc1);
  }
  p.h(0, 30, w, C.w3);
  p.h(0, 31, w, C.w1);
}

/** Dark room border: side walls and the front lip. */
export function roomEdges(p: Pix, w: number, h: number, c: string = C.wa0): void {
  p.rect(0, 0, 3, h, c);
  p.v(3, 0, h, C.ink);
  p.rect(w - 3, 0, 3, h, c);
  p.v(w - 4, 0, h, C.ink);
  p.rect(0, h - 3, w, 3, c);
  p.h(0, h - 4, w, C.ink);
}

/** Soft contact shadow below a piece of furniture. */
export function contactShadow(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h = 3): void {
  ctx.fillStyle = 'rgba(10, 8, 24, 0.28)';
  ctx.fillRect(x + 1, y, w - 2, h);
  ctx.fillStyle = 'rgba(10, 8, 24, 0.16)';
  ctx.fillRect(x, y + h, w, 1);
}

// ---------------------------------------------------------------- wall decorations

export function windowFrame(p: Pix, x: number, y: number): void {
  p.h(x - 5, y - 2, 42, C.m3);
  p.px(x - 6, y - 2, C.m5);
  p.px(x + 37, y - 2, C.m5);
  p.box(x, y, 32, 20, C.w2, C.w0);
  p.h(x + 1, y + 1, 30, C.w3);
  p.rect(x - 2, y + 20, 36, 2, C.w4);
  p.h(x - 2, y + 20, 36, C.w5);
  p.h(x - 2, y + 22, 36, C.w1);
  for (const cx of [x - 4, x + 31]) {
    p.rect(cx, y - 1, 5, 22, C.r2);
    for (let j = 0; j < 22; j += 1) {
      p.px(cx + 1 + ((j >> 2) % 2), y - 1 + j, C.r3);
      p.px(cx + 3 + ((j >> 2) % 2), y - 1 + j, C.r1);
    }
    p.h(cx, y + 11, 5, C.y2);
    p.h(cx, y + 12, 5, C.y1);
  }
}

const DAY_SKY = [C.b3, '#73b4ef', C.b4];
const DAWN_SKY = [C.p3, C.pk2, C.y4];
const DUSK_SKY = [C.p2, C.r4, C.y3];
const NIGHT_SKY = [C.b0, '#18224f', C.p0];
const SUNNY_SKY = ['#73b4ef', C.b4, '#d2ecff'];
/** Star positions before wrapping into a window: the first nine always shine, a clear night shows the rest. */
const STARS = Array.from({ length: 14 }, (_, i) => [hash(`star${i}`), hash(`sky${i}`)] as const);

/**
 * Weather over the sky: its colors by day, at dawn or dusk and by night, how much sky it covers at full
 * strength, how much thinner it gets away from where its clouds gather, and the milliseconds it takes to drift a pixel.
 */
const VEILS = {
  rain: { day: [C.m3, C.t1, C.m4], low: [C.shade, C.m2, C.m3], night: [C.m1, C.shade, C.m2], cover: 3.5, patch: 2.5, drift: 500 },
  sand: { day: [C.w4, C.w5, C.w6], low: [C.w2, C.w3, C.y2], night: [C.w0, C.w1, C.y0], cover: 1.5, patch: 0.5, drift: 120 },
  sun: { day: SUNNY_SKY, low: SUNNY_SKY, night: SUNNY_SKY, cover: 0.6, patch: 0, drift: 1 },
};

/** Where clouds gather, from 0 to 1, over a strip 16 pixels tall that wraps around every 64 pixels. */
const CLOUDS = Float32Array.from({ length: 64 * 16 }, (_, k) => {
  const a = ((k % 64) / 64) * Math.PI * 2;
  const j = k >> 6;
  return 0.5 + 0.25 * Math.sin(a * 2 + j * 0.2) + 0.15 * Math.sin(a * 3 - j * 0.3 + 1.7) + 0.1 * Math.sin(a * 5 + j * 0.5 + 0.4);
});

/**
 * Sky seen through a window (dark 0 day, 1 night): day colors turn into pink at dawn or orange at
 * dusk, then night, each change dithered in. With `sun`, the sun rises or sets in this window.
 * Weather covers it with grey clouds, amber haze or a brighter blue; `still` stops its particles.
 */
export function sky(p: Pix, x: number, y: number, w: number, h: number, dark: number, dawn: boolean, sun: boolean, t: number, weather: Weather, still: boolean): void {
  const ctx = p.ctx;
  const low = dawn ? DAWN_SKY : DUSK_SKY;
  const [from, to, k] = dark < 0.5 ? [DAY_SKY, low, dark * 2] : [low, NIGHT_SKY, dark * 2 - 1];
  const wt = still ? 0 : t;
  const veil = weather.kind === 'clear' ? undefined : VEILS[weather.kind];
  const vfrom = !veil ? from : dark < 0.5 ? veil.day : veil.low;
  const vto = !veil ? to : dark < 0.5 ? veil.low : veil.night;
  // sunshine only brightens a daytime sky
  const cover = veil ? weather.strength * veil.cover * (weather.kind === 'sun' ? Math.max(0, 1 - dark * 2) : 1) : 0;
  const shift = veil ? x + Math.floor(wt / veil.drift) : 0;
  const patch = veil?.patch ?? 0;
  for (let j = 0; j < h; j++) {
    const v = (j / h) * 3;
    const band = Math.floor(v);
    const edge = v - band > 0.65 && band < 2;
    for (let i = 0; i < w; i++) {
      const b = BAYER[(j % 4) * 4 + (i % 4)]!;
      // the weather takes the pixels the night comes to last, thicker where its clouds gather
      const covered = 15 - b < (cover - (1 - CLOUDS[(j & 15) * 64 + ((i + shift) & 63)]!) * patch) * 16;
      const bands = b < k * 16 ? (covered ? vto : to) : covered ? vfrom : from;
      p.px(x + i, y + j, bands[edge && (i + j) % 2 === 0 ? band + 1 : band]!);
    }
  }
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  // clouds and haze hide the sun, the moon and the stars; sunshine clears the clouds away
  const veiled = weather.kind === 'rain' || weather.kind === 'sand' ? weather.strength : 0;
  const clear = weather.kind === 'sun' ? weather.strength : 0;
  if (sun && dark > 0 && dark < 1 && veiled < 0.5) {
    // low over the horizon, higher as the day comes
    const sy = y + h + 1 - Math.round((1 - dark) * (h - 2));
    p.ellipse(x + w - 8, sy, 3, 3, dawn ? C.y3 : C.y2);
    p.ellipse(x + w - 8, sy, 2, 2, C.y4);
  }
  if (dark >= 0.75) {
    for (let i = 0, n = Math.round(9 * (1 - veiled) + 5 * clear); i < n; i++) {
      const [sx, sy] = STARS[i]!;
      if (clear > 0.5 || (Math.floor(t / 700) + i) % 5 !== 0) p.px(x + (sx % w), y + (sy % (h - 2)), i % 3 ? C.y4 : C.white);
    }
    if (veiled < 0.5) {
      p.ellipse(x + w - 7, y + 4, 2, 2, C.pa3);
      p.ellipse(x + w - 6, y + 3, 2, 2, to[0]!);
    }
  } else {
    const rain = weather.kind === 'rain' && weather.strength > 0.25;
    const thin = weather.kind === 'sun' || weather.kind === 'sand' ? weather.strength : 0;
    for (let i = 0, n = Math.max(0, Math.round(2 - 3 * thin)); i < n; i++) {
      const cx = x - 10 + ((t / (1800 + i * 900) + i * 17) % (w + 14));
      const cy = y + 3 + i * 6;
      // lit from below by a low sun, grey with rain
      const [cloud, under] = rain ? [C.m4, C.m3] : dark < 0.25 ? [C.white, C.b4] : dawn ? [C.pa3, C.pk] : [C.pk2, C.r4];
      p.rect(cx + 1, cy, 6, 2, cloud);
      p.rect(cx, cy + 1, 9, 2, cloud);
      p.h(cx + 1, cy + 3, 8, under);
    }
  }
  weatherFx(p, x, y, w, h, dark, weather, wt);
  ctx.restore();
  // mullions on top of the sky
  p.rect(x + 13, y, 2, h, C.w2);
  p.h(x + 13, y, 1, C.w3);
  p.rect(x, y + 7, w, 2, C.w2);
  p.h(x, y + 7, w, C.w3);
}

const GRAINS = [C.y3, C.w6, C.y2];
const NIGHT_GRAINS = [C.w3, C.y1, C.w2];
/** Arm length of the glint on the glass through one twinkle. */
const TWINKLE = [1, 2, 1, 0, 0, 0, 0, 0];

/** Over a window's sky: rain streaks and drops on the glass, blown sand grains, or a glint of sunshine. */
function weatherFx(p: Pix, x: number, y: number, w: number, h: number, dark: number, { kind, strength }: Weather, t: number): void {
  const night = dark >= 0.6;
  if (kind === 'rain') {
    for (let i = 0, n = Math.round(strength * 12); i < n; i++) {
      // each streak falls at its own pace, slanted by the wind
      const fall = ((t / (240 + (i % 3) * 60) + i * 0.37) % 1) * (h + 4) - 3;
      p.v(x + ((i * 11 + Math.floor(fall / 4)) % w), y + Math.floor(fall), 2 + (i % 2), night ? C.m4 : C.t3);
    }
    for (let i = 0, n = Math.round(strength * 5); i < n; i++) {
      // drops on the glass slide down now and then
      const dx = x + ((i * 7 + 3) % w);
      const dy = y + ((i * 5 + Math.floor(t / (1500 + i * 400))) % (h - 1));
      p.px(dx, dy, night ? C.m5 : C.t4);
      p.px(dx, dy + 1, night ? C.m1 : C.m3);
    }
  } else if (kind === 'sand') {
    const grains = night ? NIGHT_GRAINS : GRAINS;
    for (let i = 0, n = Math.round(strength * 16); i < n; i++) {
      // blown across, bobbing in the wind
      const gx = x + Math.floor(((t / (600 + (i % 4) * 150) + i * 0.29) % 1) * w);
      p.px(gx, y + ((i * 5) % h) + Math.round(Math.sin(t / 240 + i)), grains[i % 3]!);
    }
  } else if (kind === 'sun' && dark < 0.75) {
    // a glint twinkles on the glass, or stays small and still
    const size = Math.min(Math.round(strength * 2), TWINKLE[Math.floor(t / 160) % 8]!);
    const gx = x + w - 6;
    const gy = y + 3;
    if (size > 0) p.px(gx, gy, C.white);
    for (let d = 1; d <= size; d++) {
      const c = d === 1 ? C.y4 : C.pa3;
      p.px(gx - d, gy, c);
      p.px(gx + d, gy, c);
      p.px(gx, gy - d, c);
      p.px(gx, gy + d, c);
    }
  }
}

export function clockFace(p: Pix, cx: number, cy: number): void {
  p.ellipse(cx, cy, 7, 7, C.ink);
  p.ellipse(cx, cy, 6, 6, C.r2);
  p.ellipse(cx, cy, 5, 5, C.pa3);
  p.px(cx - 4, cy - 2, C.white);
  p.px(cx - 3, cy - 3, C.white);
  for (const [dx, dy] of [[0, -4], [4, 0], [0, 4], [-4, 0]] as const) p.px(cx + dx, cy + dy, C.ink2);
  p.rect(cx - 1, cy + 7, 3, 1, C.ink);
}

export function clockHands(p: Pix, cx: number, cy: number, date: Date): void {
  const m = date.getMinutes() + date.getSeconds() / 60;
  const hr = (date.getHours() % 12) + m / 60;
  const hand = (turns: number, len: number, c: string) => {
    const a = turns * Math.PI * 2;
    p.line(cx, cy, cx + Math.round(Math.sin(a) * len), cy - Math.round(Math.cos(a) * len), c);
  };
  hand(hr / 12, 2, C.ink);
  hand(m / 60, 4, C.ink2);
  const s = (date.getSeconds() / 60) * Math.PI * 2;
  p.px(cx + Math.round(Math.sin(s) * 4), cy - Math.round(Math.cos(s) * 4), C.r3);
  p.px(cx, cy, C.r2);
}

export function door(p: Pix, x: number, y: number): void {
  p.box(x, y, 24, 28, C.w1, C.w0);
  p.rect(x + 2, y + 2, 20, 26, C.w3);
  p.v(x + 2, y + 2, 26, C.w4);
  const panel = (px: number, py: number, w: number, h: number) => {
    p.rect(px, py, w, h, C.w2);
    p.h(px, py, w, C.w1);
    p.v(px, py, h, C.w1);
    p.h(px + 1, py + h - 1, w - 1, C.w4);
    p.v(px + w - 1, py + 1, h - 1, C.w4);
  };
  panel(x + 5, y + 4, 14, 9);
  panel(x + 5, y + 16, 14, 10);
  p.rect(x + 7, y + 6, 10, 5, C.b4);
  p.dither(x + 7, y + 6, 10, 5, C.pa3);
  p.px(x + 19, y + 15, C.y3);
  p.px(x + 19, y + 16, C.y1);
  p.px(x + 18, y + 15, C.y4);
}

export function doorMat(p: Pix, x: number, y: number): void {
  p.box(x, y, 28, 9, C.r1, C.ink);
  p.frame(x + 2, y + 2, 24, 5, C.y2);
  p.dither(x + 3, y + 3, 22, 3, C.r2);
}

export function whiteboard(p: Pix, x: number, y: number, seed: number): void {
  const r = rng(seed);
  p.box(x, y, 48, 24, C.m5, C.ink);
  p.frame(x + 1, y + 1, 46, 22, C.m4);
  p.rect(x + 2, y + 2, 44, 20, C.pa3);
  for (let i = 0; i < 3; i++) p.line(x + 6 + i * 14, y + 21, x + 14 + i * 14, y + 3, C.t4);
  p.frame(x + 4, y + 4, 9, 5, C.b2);
  p.frame(x + 4, y + 13, 9, 5, C.b2);
  p.line(x + 13, y + 6, x + 19, y + 9, C.r2);
  p.line(x + 13, y + 15, x + 19, y + 11, C.r2);
  p.frame(x + 19, y + 8, 9, 5, C.g2);
  for (let i = 0; i < 4; i++) p.h(x + 31, y + 4 + i * 3, 4 + Math.floor(r() * 9), C.ink2);
  for (let i = 0; i < 4; i++) p.v(x + 32 + i * 3, y + 20 - (2 + i * 2), 2 + i * 2, i === 3 ? C.r3 : C.g3);
  const notes = [C.y3, C.pk, C.b4, C.g5];
  notes.forEach((c, i) => {
    const nx = x + 6 + i * 4 + (i > 1 ? 24 : 0);
    const ny = y + 1 + (i % 2) * 2;
    if (i < 2) return;
    p.rect(nx, ny, 5, 5, c);
    p.px(nx + 4, ny + 4, C.pa0);
    p.px(nx + 2, ny, C.r2);
  });
  p.rect(x + 3, y + 24, 42, 2, C.m3);
  p.h(x + 3, y + 24, 42, C.m4);
  p.h(x + 8, y + 23, 3, C.r2);
  p.h(x + 13, y + 23, 3, C.b2);
  p.h(x + 18, y + 23, 3, C.g2);
  p.rect(x + 36, y + 22, 5, 2, C.b1);
  p.h(x + 36, y + 22, 5, C.pa1);
}

export function badgeCase(p: Pix, x: number, y: number): void {
  p.box(x, y, 26, 14, C.r1, C.ink);
  p.frame(x + 1, y + 1, 24, 12, C.w3);
  const colors = [C.y3, C.b3, C.r3, C.g4, C.p3, C.pk, C.m4, C.s4];
  colors.forEach((c, i) => {
    const bx = x + 3 + (i % 4) * 5;
    const by = y + 3 + Math.floor(i / 4) * 5;
    p.rect(bx + 1, by, 2, 4, c);
    p.rect(bx, by + 1, 4, 2, c);
    p.px(bx + 1, by + 1, C.white);
    p.px(bx + 2, by + 3, C.ink2);
  });
}

// ---------------------------------------------------------------- furniture sprites

const BOOKS: readonly (readonly [string, string, string])[] = [
  [C.r2, C.r1, C.r3], [C.b2, C.b1, C.b3], [C.g3, C.g2, C.g4], [C.y2, C.y1, C.y3], [C.p2, C.p1, C.p3],
  [C.w4, C.w2, C.w5], [C.pa1, C.pa0, C.pa2], [C.s3, C.s2, C.s4], [C.m3, C.m2, C.m4], [C.r3, C.r2, C.r4],
];

function shelfDecor(p: Pix, r: () => number, x: number, bottom: number): number {
  const kind = Math.floor(r() * 4);
  if (kind === 0) {
    // potted sprout
    p.rect(x + 1, bottom - 3, 4, 3, C.w4);
    p.h(x + 1, bottom - 3, 4, C.w5);
    p.px(x + 2, bottom - 4, C.g3);
    p.px(x + 3, bottom - 5, C.g4);
    p.px(x + 1, bottom - 5, C.g4);
    p.px(x + 4, bottom - 6, C.g5);
  } else if (kind === 1) {
    // capture ball
    p.rect(x + 1, bottom - 4, 4, 2, C.r3);
    p.rect(x + 1, bottom - 2, 4, 2, C.white);
    p.h(x + 1, bottom - 2, 4, C.ink);
    p.px(x + 2, bottom - 4, C.r4);
  } else if (kind === 2) {
    // trophy
    p.rect(x + 1, bottom - 5, 4, 2, C.y3);
    p.px(x + 2, bottom - 3, C.y2);
    p.rect(x + 1, bottom - 2, 4, 2, C.y1);
    p.px(x + 1, bottom - 5, C.y4);
  } else {
    // globe
    p.rect(x + 1, bottom - 6, 4, 4, C.b3);
    p.px(x + 2, bottom - 5, C.g4);
    p.px(x + 3, bottom - 4, C.g4);
    p.rect(x + 2, bottom - 2, 2, 2, C.w1);
  }
  return 6;
}

function books(p: Pix, r: () => number, x0: number, y0: number, w: number, h: number): void {
  let x = x0;
  while (x < x0 + w - 1) {
    const roll = r();
    if (roll < 0.07 && x0 + w - x > 7) {
      x += shelfDecor(p, r, x, y0 + h);
      continue;
    }
    if (roll < 0.13) {
      // a book leaning on its neighbour
      if (x0 + w - x > 4) {
        const [base, dark] = pick(r, BOOKS);
        for (let j = 0; j < h - 1; j++) p.h(x + Math.floor(j / 3), y0 + h - 1 - j, 2, j % 4 === 0 ? dark : base);
        x += 4;
      } else x += 1;
      continue;
    }
    const bw = 2 + Math.floor(r() * 3);
    if (x + bw > x0 + w) break;
    const bh = h - Math.floor(r() * 3);
    const [base, dark, light] = pick(r, BOOKS);
    const top = y0 + h - bh;
    p.rect(x, top, bw, bh, base);
    p.v(x, top, bh, light);
    p.v(x + bw - 1, top, bh, dark);
    p.h(x, top, bw, light);
    if (r() < 0.55) p.h(x, top + Math.max(1, Math.floor(bh / 3)), bw, r() < 0.5 ? C.y3 : C.pa2);
    if (r() < 0.35 && bh > 5) p.h(x, top + bh - 2, bw, dark);
    x += bw;
  }
}

export function bookshelf(seed: number): HTMLCanvasElement {
  return sprite(32, 44, (p) => {
    const r = rng(seed);
    p.rect(0, 0, 32, 44, C.ink);
    p.rect(1, 1, 30, 42, C.w2);
    p.v(1, 1, 42, C.w3);
    p.v(30, 1, 42, C.w1);
    p.h(1, 1, 30, C.w4);
    p.h(1, 2, 30, C.w3);
    p.rect(3, 4, 26, 36, C.w1);
    for (let x = 5; x < 29; x += 4) p.v(x, 4, 36, '#3f2519');
    for (const [top, height] of [[4, 8], [14, 8], [24, 8], [34, 6]] as const) {
      p.h(3, top, 26, C.w0);
      books(p, r, 3, top + 1, 26, height - 1);
    }
    for (const by of [12, 22, 32]) {
      p.h(2, by, 28, C.w4);
      p.h(2, by + 1, 28, C.w2);
    }
    p.rect(2, 40, 28, 3, C.w2);
    p.h(2, 40, 28, C.w3);
    p.h(2, 42, 28, C.w0);
  });
}

export function rack(): HTMLCanvasElement {
  return sprite(24, 44, (p) => {
    p.rect(0, 0, 24, 44, C.ink);
    p.rect(1, 1, 22, 42, C.m1);
    p.v(1, 1, 42, C.m2);
    p.v(22, 1, 42, C.m0);
    p.h(1, 1, 22, C.m4);
    p.h(1, 2, 22, C.m3);
    p.h(1, 3, 22, C.m2);
    p.rect(3, 5, 18, 36, C.m0);
    for (let i = 0; i < 6; i++) {
      const uy = 6 + i * 6;
      p.rect(4, uy, 16, 5, C.m2);
      p.h(4, uy, 16, C.m3);
      p.h(4, uy + 4, 16, C.m1);
      for (let vy = uy + 1; vy < uy + 4; vy += 2) p.h(10, vy, 9, C.m0);
      p.px(5, uy + 2, C.m0);
      p.px(7, uy + 2, C.m0);
    }
    p.rect(10, 7, 9, 3, C.s0);
    p.rect(2, 41, 4, 2, C.m0);
    p.rect(18, 41, 4, 2, C.m0);
  });
}

/** Blinking status LEDs and a scope trace on a rack drawn at (x, y). */
export function rackLights(p: Pix, x: number, y: number, seed: number, t: number, busy: boolean): void {
  for (let i = 0; i < 6; i++) {
    const uy = y + 6 + i * 6;
    for (const [k, lx] of [[0, 5], [1, 7]] as const) {
      const rate = 180 + ((seed * 31 + i * 17 + k * 7) % 9) * 90;
      const phase = Math.floor(t / (busy ? rate / 2 : rate)) + seed + i * 3 + k;
      const color = (i + k + seed) % 7 === 0 ? C.y3 : (i * 5 + seed) % 11 === 0 ? C.r3 : C.s4;
      if (phase % 3 !== 0) p.px(x + lx, uy + 2, color);
    }
  }
  for (let i = 0; i < 9; i++) {
    const v = Math.sin(t / (busy ? 90 : 260) + i * 0.9 + seed) * 1.2;
    p.px(x + 10 + i, y + 8 + Math.round(v), busy ? C.s4 : C.s3);
  }
}

export function cables(p: Pix, x: number): void {
  const colors = [C.b2, C.r2, C.y2, C.g3];
  colors.forEach((c, i) => p.v(x + 9 + i * 2, 0, 5, c));
}

const MUGS = [C.r2, C.b2, C.y2, C.g3, C.p2] as const;

export function desk(seed: number): HTMLCanvasElement {
  return sprite(32, 26, (p) => {
    const r = rng(seed);
    p.rect(0, 12, 32, 10, C.ink);
    p.rect(1, 13, 30, 5, C.w4);
    p.h(1, 13, 30, C.w5);
    for (let i = 0; i < 4; i++) p.h(2 + Math.floor(r() * 22), 15 + Math.floor(r() * 2), 3 + Math.floor(r() * 5), C.w3);
    p.rect(1, 18, 30, 3, C.w2);
    p.h(1, 18, 30, C.w3);
    p.h(1, 21, 30, C.w0);
    for (const lx of [1, 28]) {
      p.rect(lx, 22, 3, 4, C.ink);
      p.v(lx + 1, 22, 3, C.w1);
    }
    // monitor
    p.rect(7, 0, 18, 12, C.ink);
    p.rect(8, 1, 16, 10, C.m1);
    p.h(8, 1, 16, C.m2);
    p.rect(9, 2, 14, 7, C.s0);
    p.px(22, 10, C.s4);
    p.rect(14, 11, 4, 2, C.m1);
    p.rect(12, 13, 8, 1, C.m2);
    // keyboard and mouse
    p.rect(5, 14, 12, 3, C.ink);
    p.rect(6, 14, 10, 2, C.m4);
    p.dither(6, 14, 10, 2, C.m5);
    p.rect(19, 15, 2, 2, C.m5);
    p.px(19, 15, C.white);
    // personal items
    if (r() < 0.6) {
      const mug = pick(r, MUGS);
      p.rect(25, 12, 4, 5, C.ink);
      p.rect(26, 13, 2, 3, mug);
      p.px(26, 13, C.white);
      p.px(29, 14, C.ink);
    } else {
      p.rect(25, 13, 4, 4, C.w4);
      p.h(25, 13, 4, C.w5);
      p.px(26, 11, C.g3);
      p.px(27, 10, C.g4);
      p.px(28, 12, C.g4);
      p.px(25, 12, C.g5);
    }
    if (r() < 0.5) {
      p.rect(1, 13, 5, 4, C.pa2);
      p.h(2, 14, 3, C.pa0);
      p.h(2, 15, 2, C.pa0);
    }
    if (r() < 0.5) p.rect(22, 1, 2, 2, pick(r, [C.y3, C.pk, C.g5]));
  });
}

/** Scrolling code on a desk monitor drawn at (x, y). */
export function deskScreen(p: Pix, x: number, y: number, seed: number, t: number, busy: boolean): void {
  const sx = x + 9;
  const sy = y + 2;
  p.rect(sx, sy, 14, 7, busy ? C.s1 : C.s0);
  const scroll = Math.floor(t / (busy ? 220 : 1400));
  const colors = [C.s4, C.b3, C.y3, C.pk, C.pa3, C.s3];
  for (let row = 0; row < 3; row++) {
    const line = scroll + row;
    const r = rng(seed * 977 + line);
    let cx = sx + 1 + Math.floor(r() * 3);
    const segments = 1 + Math.floor(r() * 3);
    for (let s = 0; s < segments && cx < sx + 13; s++) {
      const len = Math.min(2 + Math.floor(r() * 4), sx + 13 - cx);
      p.h(cx, sy + 1 + row * 2, len, pick(r, colors));
      cx += len + 1;
    }
  }
  if (busy && Math.floor(t / 400) % 2) p.px(sx + 12, sy + 5, C.s5);
}

/** Steam curling up from (x, y). */
export function steam(p: Pix, x: number, y: number, t: number, height = 6): void {
  for (let i = 0; i < 3; i++) {
    const k = ((t / 900 + i / 3) % 1) * height;
    const dx = Math.round(Math.sin((t / 300) + i * 2) * 1);
    p.px(x + dx, y - Math.round(k), i === 1 ? C.white : C.pa2);
  }
}

export function mapTable(seed: number): HTMLCanvasElement {
  return sprite(48, 30, (p) => {
    const r = rng(seed);
    p.rect(0, 4, 48, 18, C.ink);
    p.rect(1, 5, 46, 16, C.w3);
    p.h(1, 5, 46, C.w4);
    p.h(1, 20, 46, C.w2);
    const n = noise(seed, 4);
    for (let j = 0; j < 12; j++) {
      for (let i = 0; i < 42; i++) {
        const dx = (i - 21) / 21;
        const dy = (j - 6) / 6;
        const v = n(i / 42, j / 12) * 0.7 + (1 - Math.sqrt(dx * dx + dy * dy)) * 0.55;
        const c = v > 0.92 ? C.m5 : v > 0.82 ? C.m3 : v > 0.7 ? C.g3 : v > 0.6 ? C.g4 : v > 0.55 ? C.y3 : v > 0.45 ? C.b4 : C.b3;
        p.px(3 + i, 7 + j, c);
      }
    }
    for (const [cx, cy] of [[3, 7], [44, 7], [3, 18], [44, 18]] as const) p.px(cx, cy, C.w3);
    for (let i = 0; i < 12; i += 2) p.px(12 + i, 12 + Math.round(Math.sin(i / 2) * 2), C.r2);
    p.rect(11, 11, 2, 2, C.ink);
    p.rect(25, 12, 2, 2, C.ink);
    p.line(33, 9, 35, 11, C.r3);
    p.line(35, 9, 33, 11, C.r3);
    p.px(5, 16, C.ink2);
    p.px(5, 14, C.ink2);
    p.px(4, 15, C.ink2);
    p.px(6, 15, C.ink2);
    // magnifying glass
    p.ellipse(38, 15, 3, 3, C.m4);
    p.ellipse(38, 15, 2, 2, C.b4);
    p.px(37, 14, C.white);
    p.line(41, 18, 44, 20, C.w1);
    // scroll
    p.rect(1, 1, 10, 3, C.pa1);
    p.h(1, 1, 10, C.pa2);
    p.px(5, 2, C.r2);
    if (r() < 2) p.px(11, 2, C.pa0);
    p.rect(0, 22, 48, 4, C.ink);
    p.rect(1, 22, 46, 3, C.w2);
    p.h(1, 22, 46, C.w3);
    for (const lx of [2, 22, 43]) {
      p.rect(lx, 26, 3, 4, C.ink);
      p.v(lx + 1, 26, 3, C.w1);
    }
  });
}

export function radio(): HTMLCanvasElement {
  return sprite(32, 40, (p) => {
    p.rect(0, 24, 32, 8, C.ink);
    p.rect(1, 25, 30, 3, C.w4);
    p.h(1, 25, 30, C.w5);
    p.rect(1, 28, 30, 3, C.w2);
    for (const lx of [1, 28]) {
      p.rect(lx, 32, 3, 8, C.ink);
      p.v(lx + 1, 32, 7, C.w1);
    }
    p.rect(2, 11, 28, 15, C.ink);
    p.rect(3, 12, 26, 13, C.m2);
    p.h(3, 12, 26, C.m3);
    p.h(3, 24, 26, C.m1);
    for (let j = 0; j < 8; j += 2) for (let i = 0; i < 8; i += 2) p.px(5 + i + (j % 4 ? 1 : 0), 15 + j, C.m0);
    p.rect(15, 14, 12, 4, C.ink);
    p.rect(16, 15, 10, 2, C.s1);
    for (let i = 0; i < 10; i += 2) p.px(16 + i, 15, C.s3);
    for (const kx of [17, 23]) {
      p.rect(kx, 20, 3, 3, C.y1);
      p.rect(kx, 20, 2, 2, C.y2);
      p.px(kx, 20, C.y4);
    }
    p.rect(24, 9, 4, 3, C.m3);
    p.v(26, 1, 9, C.m4);
    p.v(27, 1, 9, C.m1);
    p.px(26, 4, C.m5);
    p.px(26, 7, C.m5);
  });
}

/** Tuning needle, antenna light and signal waves on a radio drawn at (x, y). */
export function radioLights(p: Pix, x: number, y: number, t: number, busy: boolean): void {
  const needle = Math.round((Math.sin(t / (busy ? 300 : 2000)) * 0.5 + 0.5) * 9);
  p.v(x + 16 + needle, y + 15, 2, C.r3);
  if (Math.floor(t / (busy ? 250 : 900)) % 2) p.px(x + 26, y, C.r3);
  if (!busy) return;
  const k = (t / 600) % 1;
  for (let i = 0; i < 2; i++) {
    const rad = 2 + Math.floor(((k + i / 2) % 1) * 5);
    p.px(x + 26 - rad, y - 1, C.b4);
    p.px(x + 26 + rad, y - 1, C.b4);
    p.px(x + 26 - rad + 1, y - 2, C.b4);
    p.px(x + 26 + rad - 1, y - 2, C.b4);
  }
}

export function workbench(seed: number): HTMLCanvasElement {
  return sprite(48, 28, (p) => {
    const r = rng(seed);
    p.rect(0, 8, 48, 12, C.ink);
    for (let x = 1; x < 47; x += 3) p.rect(x, 9, 3, 5, (x / 3) % 2 ? C.w4 : C.w3);
    p.h(1, 9, 46, C.w5);
    p.rect(1, 14, 46, 5, C.w2);
    p.h(1, 14, 46, C.w3);
    for (const dx of [6, 30]) {
      p.frame(dx, 15, 12, 3, C.w1);
      p.px(dx + 6, 16, C.m4);
    }
    for (const lx of [1, 44]) {
      p.rect(lx, 19, 3, 9, C.ink);
      p.v(lx + 1, 19, 8, C.w1);
    }
    p.rect(3, 23, 42, 2, C.w2);
    p.rect(26, 19, 12, 4, C.r1);
    p.rect(26, 19, 12, 1, C.r3);
    p.h(30, 18, 4, C.m4);
    // vise
    p.rect(2, 4, 8, 5, C.ink);
    p.rect(3, 5, 6, 3, C.m3);
    p.h(3, 5, 6, C.m4);
    p.h(0, 7, 3, C.m4);
    // hammer, wrench, screwdrivers
    p.line(13, 11, 19, 7, C.w5);
    p.rect(18, 5, 3, 3, C.m4);
    p.px(18, 5, C.m5);
    p.line(22, 12, 27, 8, C.m4);
    p.px(27, 7, C.m4);
    p.px(28, 8, C.m4);
    p.h(30, 11, 3, C.r3);
    p.h(33, 11, 3, C.m5);
    p.h(30, 13, 3, C.y3);
    p.h(33, 13, 4, C.m5);
    // gear and blueprint
    p.ellipse(42, 6, 3, 3, C.y2);
    for (const [gx, gy] of [[42, 2], [46, 6], [42, 10], [38, 6]] as const) p.px(gx, gy, C.y1);
    p.px(42, 6, C.ink);
    p.rect(36, 10, 10, 3, C.b2);
    for (let i = 0; i < 10; i += 3) p.v(36 + i, 10, 3, C.b4);
    if (r() < 0.5) p.px(10, 12, C.m5);
  });
}

export function counter(): HTMLCanvasElement {
  return sprite(48, 24, (p) => {
    p.rect(0, 8, 48, 16, C.ink);
    p.rect(1, 9, 46, 3, C.w4);
    p.h(1, 9, 46, C.w5);
    p.h(1, 12, 46, C.w2);
    p.rect(1, 13, 46, 8, C.wc2);
    for (const px of [3, 18, 33]) {
      p.rect(px, 14, 12, 6, C.wc2);
      p.h(px, 14, 12, C.wc3);
      p.v(px, 14, 6, C.wc3);
      p.h(px + 1, 19, 11, C.wc1);
      p.v(px + 11, 15, 4, C.wc1);
    }
    p.rect(1, 21, 46, 2, C.w1);
    // service bell
    p.rect(20, 7, 9, 2, C.m4);
    p.h(20, 8, 9, C.m3);
    p.rect(21, 3, 7, 4, C.y2);
    p.rect(22, 2, 5, 1, C.y2);
    p.px(22, 3, C.y4);
    p.px(23, 3, C.y4);
    p.h(21, 6, 7, C.y1);
    p.px(24, 1, C.y1);
    // notepad and pen
    p.rect(6, 6, 7, 4, C.pa3);
    p.h(7, 7, 5, C.ink2);
    p.h(7, 8, 3, C.ink2);
    p.line(14, 9, 17, 6, C.b2);
    // sign
    p.rect(35, 3, 7, 6, C.ink);
    p.rect(36, 4, 5, 4, C.pa2);
    p.v(38, 4, 2, C.r3);
    p.px(38, 7, C.r3);
  });
}

export function readingTable(): HTMLCanvasElement {
  return sprite(32, 24, (p) => {
    p.ellipse(16, 11, 15, 6, C.ink);
    p.ellipse(16, 11, 14, 5, C.w2);
    p.ellipse(16, 10, 14, 5, C.w4);
    p.h(6, 6, 12, C.w5);
    p.h(4, 7, 4, C.w5);
    p.rect(14, 16, 4, 5, C.ink);
    p.rect(15, 16, 2, 5, C.w1);
    p.ellipse(16, 22, 6, 1, C.ink);
    p.h(12, 22, 9, C.w2);
    // open book
    p.rect(8, 8, 11, 4, C.b1);
    p.rect(8, 7, 5, 4, C.pa3);
    p.rect(14, 7, 5, 4, C.pa3);
    p.v(13, 7, 4, C.pa0);
    p.h(9, 8, 3, C.pa0);
    p.h(15, 8, 3, C.pa0);
    p.h(9, 9, 2, C.pa0);
    p.h(15, 9, 3, C.pa0);
    // lamp
    p.v(25, 3, 6, C.m3);
    p.rect(23, 9, 5, 1, C.m2);
    p.rect(22, 0, 7, 3, C.y1);
    p.rect(23, 0, 5, 2, C.y3);
    p.px(23, 0, C.y4);
  });
}

export function rug(p: Pix, x: number, y: number, w: number, h: number): void {
  p.box(x, y, w, h, C.r1, C.ink);
  p.frame(x + 3, y + 3, w - 6, h - 6, C.y2);
  for (let i = x + 4; i < x + w - 4; i += 2) {
    p.px(i, y + 1, C.r2);
    p.px(i, y + h - 2, C.r2);
  }
  p.rect(x + 5, y + 5, w - 10, h - 10, C.b1);
  for (let j = 0; j < h - 10; j++) {
    for (let i = 0; i < w - 10; i++) {
      const d = (i + j) % 10;
      const e = (i - j + 1000) % 10;
      if (d === 0 || e === 0) p.px(x + 5 + i, y + 5 + j, C.p1);
    }
  }
  const cx = x + Math.floor(w / 2);
  const cy = y + Math.floor(h / 2);
  for (const [rad, c] of [[12, C.y2], [10, C.r2], [7, C.pa2], [5, C.r1], [2, C.y3]] as const) {
    for (let j = -rad; j <= rad; j++) {
      const half = rad - Math.abs(j);
      p.h(cx - half * 2, cy + j, half * 4 + 1, c);
    }
  }
  for (let j = y + 2; j < y + h - 2; j += 2) {
    p.h(x - 2, j, 2, C.pa1);
    p.h(x + w, j, 2, C.pa1);
  }
}

export function cushion(p: Pix, x: number, y: number, base: string, dark: string, light: string): void {
  p.ellipse(x + 9, y + 6, 9, 6, C.ink);
  p.ellipse(x + 9, y + 6, 8, 5, dark);
  p.ellipse(x + 9, y + 5, 8, 4, base);
  p.ellipse(x + 7, y + 4, 4, 2, light);
  p.h(x + 3, y + 6, 13, dark);
  p.px(x + 9, y + 6, C.ink2);
}

/** Two tatami mats side by side, 79 by 33: rush weave and cloth borders on the long sides. */
export function tatami(p: Pix, x: number, y: number): void {
  const r = rng(63);
  for (const mx of [x, x + 39]) {
    p.rect(mx, y, 40, 33, C.ink);
    p.rect(mx + 1, y + 1, 38, 30, '#cbc28a');
    for (let j = y + 4; j < y + 28; j += 2) p.h(mx + 1, j, 38, '#b7ad74');
    for (let i = 0; i < 26; i++) p.px(mx + 1 + Math.floor(r() * 38), y + 3 + Math.floor(r() * 25), '#ddd5a2');
    for (const by of [y + 1, y + 28]) {
      p.rect(mx + 1, by, 38, 3, C.g1);
      p.h(mx + 1, by, 38, C.g2);
      p.h(mx + 1, by + 1, 38, C.g2);
      for (let i = mx + 3; i < mx + 38; i += 4) p.px(i, by + 1, C.g3);
    }
    // the mat's thickness, seen from the front
    p.h(mx + 1, y + 31, 38, '#8f8655');
  }
}

/** Low tea table with a bonsai in a glazed pot and an incense stick, 20 by 20. */
export function bonsaiTable(): HTMLCanvasElement {
  return sprite(20, 20, (p) => {
    p.rect(0, 11, 20, 6, C.ink);
    p.rect(1, 12, 18, 2, C.w4);
    p.h(1, 12, 18, C.w5);
    p.rect(1, 14, 18, 2, C.w2);
    p.h(1, 15, 18, C.w1);
    for (const x of [1, 16]) {
      p.rect(x, 17, 3, 3, C.ink);
      p.v(x + 1, 17, 2, C.w1);
    }
    p.rect(2, 8, 11, 5, C.ink);
    p.rect(3, 9, 9, 3, C.b2);
    p.h(3, 9, 9, C.b3);
    p.h(3, 11, 9, C.b1);
    p.px(4, 10, C.b4);
    // a twisted trunk with three foliage pads
    for (const [x, y] of [[7, 8], [7, 7], [8, 6], [8, 5], [7, 4]] as const) {
      p.px(x, y, C.w2);
      p.px(x + 1, y, C.w1);
    }
    p.px(7, 6, C.w1);
    for (const [cx, cy, rx] of [[3, 5, 3], [13, 4, 3], [8, 2, 4]] as const) {
      p.ellipse(cx, cy + 1, rx, 1, C.g1);
      p.ellipse(cx, cy, rx, 1, C.g3);
      p.h(cx - 1, cy - 1, 2, C.g4);
      p.px(cx + 1, cy, C.g2);
      p.px(cx - 1, cy - 1, C.g5);
    }
    // incense burner, the stick and its ember
    p.rect(15, 10, 4, 3, C.ink);
    p.h(16, 10, 2, C.m4);
    p.h(16, 11, 2, C.m2);
    p.line(17, 9, 18, 5, C.r1);
    p.px(18, 5, C.r3);
    p.px(18, 4, C.y4);
  });
}

export function floorLamp(): HTMLCanvasElement {
  return sprite(12, 38, (p) => {
    p.ellipse(6, 35, 5, 2, C.ink);
    p.ellipse(6, 35, 4, 1, C.m2);
    p.v(6, 9, 26, C.m3);
    p.v(5, 9, 26, C.m1);
    p.rect(2, 1, 9, 9, C.ink);
    p.rect(3, 2, 7, 7, C.y3);
    p.rect(1, 8, 11, 2, C.ink);
    p.h(2, 8, 9, C.y2);
    p.v(3, 2, 6, C.y4);
    p.h(3, 2, 7, C.y4);
  });
}

export function plant(seed: number): HTMLCanvasElement {
  return sprite(20, 32, (p) => {
    const r = rng(seed);
    const leaves = 7 + Math.floor(r() * 4);
    for (let i = 0; i < leaves; i++) {
      const a = -1.25 + (2.5 * i) / (leaves - 1) + (r() - 0.5) * 0.2;
      const len = 9 + Math.floor(r() * 8);
      for (let s = 0; s <= len; s++) {
        const k = s / len;
        const bend = k * k * 3;
        const lx = 10 + Math.sin(a) * s * 0.8 + Math.sign(a) * bend;
        const ly = 22 - Math.cos(a) * s * 0.9 + bend * 0.6;
        const width = k < 0.15 ? 0 : Math.round(Math.sin(k * Math.PI) * 2);
        const c = k > 0.75 ? C.g4 : k > 0.35 ? C.g3 : C.g2;
        p.rect(Math.round(lx) - width, Math.round(ly), width * 2 + 1, 1, c);
        if (width > 0 && k > 0.3) p.px(Math.round(lx) - width, Math.round(ly), C.g5);
        if (width > 1) p.px(Math.round(lx) + width, Math.round(ly), C.g1);
      }
    }
    p.rect(4, 22, 12, 2, C.ink);
    p.h(5, 22, 10, C.w5);
    p.rect(5, 23, 10, 1, C.w0);
    p.rect(5, 24, 10, 7, C.ink);
    p.rect(6, 24, 8, 6, '#c0613a');
    p.v(6, 24, 6, '#de8a5a');
    p.v(13, 24, 6, '#8e3f25');
    p.h(6, 27, 8, '#a84f30');
  });
}

export function coffeeCorner(): HTMLCanvasElement {
  return sprite(32, 36, (p) => {
    p.rect(0, 16, 32, 20, C.ink);
    p.rect(1, 16, 30, 2, C.pa2);
    p.h(1, 16, 30, C.pa3);
    p.rect(1, 18, 30, 17, C.w2);
    p.frame(2, 19, 13, 15, C.w1);
    p.frame(17, 19, 13, 15, C.w1);
    p.px(13, 26, C.m4);
    p.px(18, 26, C.m4);
    p.h(1, 34, 30, C.w0);
    p.rect(3, 1, 15, 16, C.ink);
    p.rect(4, 2, 13, 14, C.m1);
    p.h(4, 2, 13, C.m2);
    p.h(4, 4, 13, C.r2);
    p.px(14, 6, C.s4);
    p.rect(6, 9, 9, 6, C.m0);
    p.rect(8, 10, 5, 5, C.b4);
    p.rect(8, 12, 5, 3, C.w1);
    p.px(8, 10, C.white);
    p.v(13, 11, 3, C.m0);
    for (let i = 0; i < 3; i++) {
      p.rect(21, 13 - i * 2, 6, 2, C.pa3);
      p.h(21, 14 - i * 2, 6, C.r2);
    }
  });
}

export function waterCooler(): HTMLCanvasElement {
  return sprite(14, 32, (p) => {
    p.rect(2, 0, 10, 13, C.ink);
    p.rect(3, 1, 8, 11, C.b4);
    p.dither(3, 4, 8, 8, C.b3);
    p.v(4, 2, 8, C.white);
    p.h(3, 3, 8, C.b3);
    p.rect(5, 12, 4, 1, C.b2);
    p.rect(1, 13, 12, 19, C.ink);
    p.rect(2, 13, 10, 18, C.m5);
    p.v(2, 13, 18, C.m6);
    p.v(11, 13, 18, C.m4);
    p.px(4, 16, C.r3);
    p.px(9, 16, C.b3);
    p.rect(3, 20, 8, 2, C.m3);
    p.frame(3, 23, 8, 6, C.m4);
  });
}

export function bubbles(p: Pix, x: number, y: number, t: number): void {
  for (let i = 0; i < 3; i++) {
    const k = (t / 1500 + i / 3) % 1;
    p.px(x + 4 + ((i * 3) % 6), y + 11 - Math.round(k * 8), C.white);
  }
}

/** Swivel chair seen from behind, its backrest hiding the lower body of whoever sits in it. */
export function chair(base: string, dark: string, light: string): HTMLCanvasElement {
  return sprite(14, 13, (p) => {
    p.rect(2, 0, 10, 2, C.ink);
    p.h(3, 0, 8, C.m2);
    p.rect(1, 1, 12, 8, C.ink);
    p.rect(2, 2, 10, 6, base);
    p.h(2, 2, 10, light);
    p.v(2, 3, 4, light);
    p.h(3, 7, 9, dark);
    p.v(11, 3, 4, dark);
    p.rect(6, 9, 2, 2, C.m3);
    p.v(7, 9, 2, C.m1);
    p.rect(1, 11, 12, 1, C.m2);
    p.h(2, 11, 4, C.m3);
    for (const x of [0, 6, 12]) p.rect(x, 12, 2, 1, C.ink);
  });
}

export function bin(): HTMLCanvasElement {
  return sprite(10, 12, (p) => {
    p.ellipse(5, 3, 4, 2, C.ink);
    p.rect(1, 3, 9, 8, C.ink);
    p.rect(2, 4, 7, 7, C.m3);
    for (let x = 3; x < 9; x += 2) p.v(x, 5, 5, C.m2);
    p.v(2, 4, 7, C.m4);
    p.ellipse(5, 3, 3, 1, C.m1);
    p.rect(3, 1, 3, 2, C.pa3);
    p.px(4, 1, C.pa1);
    p.px(6, 2, C.pa2);
    p.h(2, 11, 7, C.m1);
  });
}

const TERRACOTTA = { o: C.ink, a: '#de8a5a', b: '#c0613a', c: '#a84f30', d: '#8e3f25', r: C.w5, s: C.w0 };

/** A terracotta pot `w` wide, its rim at `y`. */
function pot(p: Pix, x: number, y: number, w: number, h: number): void {
  p.rect(x, y, w, 2, C.ink);
  p.h(x + 1, y, w - 2, TERRACOTTA.r);
  p.h(x + 1, y + 1, w - 2, TERRACOTTA.s);
  p.rect(x + 1, y + 2, w - 2, h - 2, C.ink);
  p.rect(x + 2, y + 2, w - 4, h - 3, TERRACOTTA.b);
  p.v(x + 2, y + 2, h - 3, TERRACOTTA.a);
  p.v(x + w - 3, y + 2, h - 3, TERRACOTTA.d);
  p.h(x + 2, y + 4, w - 4, TERRACOTTA.c);
}

export function cactus(): HTMLCanvasElement {
  return sprite(12, 22, (p) => {
    p.map(0, 0, [
      '....offo....',
      '...ohggdo...',
      '...ohsgdo...',
      '...ohggdooo.',
      '...ohggdohdo',
      '...ohgsdohdo',
      '.ooohggdohdo',
      'ohdohggdgddo',
      'ohdohgsgddo.',
      'ohdohggdoo..',
      'ogggggsdo...',
      '.ooohggdo...',
      '...ohgsdo...',
      '...ohggdo...',
      '...ohggdo...',
    ], { o: C.ink, g: C.g3, h: C.g4, d: C.g2, s: C.g5, f: C.pk });
    pot(p, 1, 14, 10, 8);
  });
}

export function bookStack(): HTMLCanvasElement {
  return sprite(14, 14, (p) => {
    const books = [
      [1, 12, C.r3, C.r2],
      [0, 12, C.g3, C.g2],
      [2, 11, C.b3, C.b2],
      [1, 10, C.y3, C.y2],
    ] as const;
    books.forEach(([x, w, top, side], i) => {
      const y = 10 - i * 3;
      p.rect(x, y, w, 4, C.ink);
      p.h(x + 1, y + 1, w - 2, top);
      p.h(x + 1, y + 2, w - 2, side);
      p.rect(x + w - 4, y + 2, 3, 1, C.pa2);
    });
    // a ribbon marks the page in the top book
    p.v(4, 2, 3, C.r3);
  });
}

export function beanbag(): HTMLCanvasElement {
  return sprite(24, 18, (p) => {
    p.ellipse(12, 6, 8, 4, C.ink);
    p.ellipse(12, 11, 11, 6, C.ink);
    p.ellipse(12, 6, 7, 3, C.r3);
    p.ellipse(12, 11, 10, 5, C.r3);
    // the dent where someone sat, the seams and the light on the top
    p.ellipse(12, 10, 6, 2, C.r2);
    p.h(3, 14, 18, C.r2);
    p.h(5, 15, 14, C.r1);
    p.ellipse(9, 4, 3, 1, C.r4);
    p.px(5, 9, C.r4);
    p.px(18, 7, C.r2);
  });
}

/** A potted fir with baubles, a garland and a star; `treeLights` blinks on it. */
export function christmasTree(): HTMLCanvasElement {
  return sprite(26, 44, (p) => {
    p.rect(12, 32, 3, 4, C.w1);
    pot(p, 7, 34, 13, 10);
    // three tiers, the lowest first so each one overlaps the next
    for (const [top, h, half] of [[19, 15, 12], [11, 14, 9], [4, 12, 6]] as const) {
      for (let j = 0; j < h; j++) {
        const hw = Math.round((half * j) / (h - 1));
        p.h(13 - hw - 1, top + j, hw * 2 + 3, C.ink);
        p.h(13 - hw, top + j, hw * 2 + 1, j > h - 3 ? C.g1 : C.g2);
        p.h(13 - hw, top + j, Math.ceil(hw * 0.7), C.g3);
      }
      p.h(13 - half, top + h, half * 2 + 1, C.ink);
    }
    for (const [x, y, c, shine] of [[10, 13, C.r3, C.r4], [16, 21, C.b3, C.b4], [7, 23, C.y3, C.y4], [19, 31, C.r3, C.r4], [12, 29, C.p3, C.pk2], [5, 32, C.b3, C.b4]] as const) {
      p.rect(x, y, 2, 2, c);
      p.px(x, y, shine);
    }
    p.h(12, 1, 3, C.y3);
    p.v(13, 0, 5, C.y3);
    p.h(11, 2, 5, C.y3);
    p.px(13, 2, C.y4);
  });
}

const GARLAND = [[10, 10], [13, 11], [16, 12], [8, 18], [12, 19], [15, 18], [18, 20], [5, 28], [9, 27], [15, 26], [20, 27]] as const;
/** The garland, one light in three off in turn. */
export function treeLights(p: Pix, x: number, y: number, t: number): void {
  const step = Math.floor(t / 600);
  GARLAND.forEach(([dx, dy], i) => p.px(x + dx, y + dy, (i + step) % 3 ? [C.y4, C.r4, C.s5][i % 3]! : C.g1));
}

/** A brick hearth under a wooden mantel with two stockings and a candle, its fire drawn by `flame`. */
export function brickFireplace(): HTMLCanvasElement {
  return sprite(36, 40, (p) => {
    const r = rng(12);
    p.rect(2, 6, 32, 34, C.ink);
    for (let y = 9, row = 0; y < 38; y += 4, row++) {
      for (let x = row % 2 ? -1 : 3; x < 33; x += 8) {
        const [left, right] = [Math.max(3, x), Math.min(33, x + 7)];
        const c = pick(r, [C.r2, '#97382f', '#b5483a']);
        p.rect(left, y, right - left, 3, c);
        p.h(left, y, right - left, '#c9604c');
      }
    }
    // the arched opening
    p.rect(9, 20, 18, 18, C.ink);
    p.ellipse(18, 20, 9, 3, C.ink);
    p.rect(11, 35, 14, 2, C.w1);
    p.h(12, 35, 12, C.w3);
    p.rect(0, 37, 36, 3, C.ink);
    p.h(1, 38, 34, C.m3);
    // the mantel and what stands on it
    p.rect(0, 5, 36, 4, C.ink);
    p.rect(1, 6, 34, 2, C.w3);
    p.h(1, 6, 34, C.w5);
    p.rect(28, 1, 2, 4, C.pa3);
    p.px(28, 0, C.y3);
    p.rect(5, 3, 5, 2, C.g3);
    p.px(6, 2, C.g4);
    p.px(8, 2, C.r3);
    for (const [x, c] of [[4, C.g3], [28, C.b3]] as const) {
      p.rect(x, 9, 4, 2, C.white);
      p.rect(x, 11, 3, 4, c);
      p.rect(x, 14, 5, 2, c);
    }
  });
}

/** A poster taped to the wall: a rocket at night, a snowy peak or a lightning bolt. */
export function poster(v: number): HTMLCanvasElement {
  return sprite(14, 18, (p) => {
    p.box(0, 1, 14, 17, [C.b1, C.b4, C.p2][v]!);
    if (v === 0) {
      for (const [x, y] of [[3, 4], [10, 3], [11, 9], [3, 11]] as const) p.px(x, y, C.white);
      p.rect(6, 6, 2, 6, C.t4);
      p.px(7, 7, C.b3);
      p.h(6, 5, 2, C.r3);
      p.px(5, 11, C.r3);
      p.px(8, 11, C.r3);
      p.h(6, 12, 2, C.y3);
      p.px(6, 13, C.r4);
    } else if (v === 1) {
      for (let i = 0; i < 7; i++) p.h(7 - i, 7 + i, 2 * i + 1, i < 2 ? C.white : C.m3);
      p.dither(2, 11, 10, 3, C.m2);
      p.rect(10, 3, 2, 2, C.y3);
      p.rect(1, 14, 12, 3, C.g3);
    } else {
      for (const dx of [0, 1]) {
        p.line(8 + dx, 3, 5 + dx, 9, C.y3);
        p.line(9 + dx, 9, 6 + dx, 15, C.y3);
      }
      p.h(5, 9, 6, C.y3);
      p.px(10, 4, C.y4);
    }
    // tape on the top corners
    p.rect(0, 0, 3, 2, C.pa1);
    p.rect(11, 0, 3, 2, C.pa1);
  });
}

/** A gilded frame around a sunset over the sea. */
export function painting(): HTMLCanvasElement {
  return sprite(20, 15, (p) => {
    p.box(0, 0, 20, 15, C.y2, C.y0);
    p.frame(1, 1, 18, 13, C.y3);
    p.rect(2, 2, 16, 3, C.pk2);
    p.rect(2, 5, 16, 3, C.r4);
    p.ellipse(10, 8, 2, 2, C.y3);
    p.rect(2, 9, 16, 4, C.b2);
    p.h(3, 10, 4, C.b4);
    p.h(13, 11, 3, C.b4);
    for (const y of [9, 10, 11, 12]) p.px(10 + (y % 2), y, C.y3);
  });
}

/** A plank on two brackets with books, a potted plant and a mug. */
export function wallShelf(): HTMLCanvasElement {
  return sprite(26, 13, (p) => {
    p.rect(0, 9, 26, 2, C.w3);
    p.h(0, 9, 26, C.w4);
    p.h(0, 11, 26, C.w1);
    for (const x of [3, 21]) {
      p.v(x, 11, 2, C.m2);
      p.px(x + 1, 11, C.m2);
    }
    for (const [x, y, c] of [[2, 2, C.r2], [4, 3, C.b2], [6, 1, C.g3], [8, 4, C.y2]] as const) {
      p.rect(x, y, 2, 9 - y, c);
      p.px(x, y, C.pa2);
    }
    p.rect(14, 6, 5, 3, C.r2);
    p.h(14, 6, 5, C.r3);
    p.ellipse(16, 4, 3, 2, C.g3);
    p.px(15, 2, C.g4);
    p.px(18, 3, C.g4);
    p.rect(21, 5, 3, 4, C.t4);
    p.v(21, 5, 4, C.t3);
    p.px(24, 6, C.t3);
    p.px(24, 7, C.t3);
  });
}

/** A wall-mounted neon lightning bolt on a dark acrylic backing with a soft magenta halo. */
export function neonSign(): HTMLCanvasElement {
  return sprite(16, 20, (p) => {
    p.map(
      0,
      0,
      [
        '..KKKKKKKKKKKK..',
        '.KSMBBBBBBBBMSK.',
        'KBBBBBGGGGGBBBBK',
        'KBBBBGGNHNGBBBBK',
        'KBBBGGNLWNGGBBBK',
        'KBBGGNLWNGGBBBBK',
        'KBBGNLWNGGBBBBBK',
        'KBGGNLWNNGGGGGKK',
        'KBGNLWWWWWWLNGBK',
        'KBBGGNNNNLWWNGBK',
        'KBBBBBBGNLWNGGBK',
        'KBBBBBGNLWNGGBBK',
        'KBBBBGNLWNGGBBBK',
        'KBBBGNLWNGBBBBBK',
        'KBBBGNWNGBBBBBBK',
        'KBBBBGNGGBBBBBBK',
        'KBBBBBGGGBBBBBBK',
        '.KSMBBBBBBBBMSK.',
        '..KKKKKKKKKKKK..',
        '.......MM.......',
      ],
      {
        K: C.ink,
        B: C.p0,
        G: C.p2,
        H: C.p3,
        N: C.pk,
        L: C.pk2,
        W: C.white,
        M: C.m2,
        S: C.m4,
      },
    );
  });
}

/** An oval mirror in a thin metal frame with a soft diagonal glint across the glass. */
export function wallMirror(): HTMLCanvasElement {
  const w = 21;
  const h = 25;
  // glass width per row, from the top of the oval to the bottom
  const inner = [0, 0, 5, 7, 9, 11, 11, 13, 13, 15, 15, 17, 17, 17, 15, 15, 13, 13, 11, 11, 9, 7, 5, 0, 0];
  return sprite(w, h, (p) => {
    inner.forEach((iw, y) => {
      const ow = iw ? iw + 4 : y === 0 || y === h - 1 ? 3 : 7;
      const x0 = (w - ow) >> 1;
      for (let x = x0; x < x0 + ow; x++) {
        if (x === x0 || x === x0 + ow - 1 || y === 0 || y === h - 1) {
          p.px(x, y, C.ink);
        } else if (!iw || x < x0 + 2 || x > x0 + ow - 3) {
          p.px(x, y, y <= 10 ? C.m5 : y <= 14 ? C.m4 : C.m2);
        } else {
          const s = x + y;
          let c: string = s >= 30 ? C.t3 : C.b4;
          if (s === 16 && y >= 4 && y <= 7) c = C.m6;
          if (s === 19 && y >= 8 && y <= 13) c = C.m6;
          if (s === 20 && y >= 6 && y <= 15) c = y >= 9 && y <= 12 ? C.white : C.m6;
          p.px(x, y, c);
        }
      }
    });
  });
}

export function easel(): HTMLCanvasElement {
  return sprite(20, 34, (p) => {
    p.line(10, 18, 10, 30, C.w1);
    p.line(9, 4, 2, 33, C.w2);
    p.line(10, 4, 3, 33, C.w3);
    p.line(10, 4, 17, 33, C.w3);
    p.line(11, 4, 18, 33, C.w2);
    p.h(6, 27, 9, C.w2);
    p.rect(8, 0, 4, 4, C.ink);
    p.rect(9, 1, 2, 2, C.w3);
    // the canvas: a hill under the sun
    p.rect(2, 3, 16, 15, C.ink);
    p.rect(3, 4, 14, 13, C.b4);
    p.rect(13, 5, 3, 3, C.y3);
    p.px(13, 5, C.b4);
    p.ellipse(7, 16, 7, 4, C.g3);
    p.ellipse(7, 14, 4, 1, C.g4);
    p.rect(3, 16, 14, 1, C.g2);
    p.rect(1, 18, 18, 2, C.ink);
    p.h(2, 18, 16, C.w4);
    p.px(15, 17, C.r3);
    p.px(16, 17, C.b2);
  });
}

export function guitar(): HTMLCanvasElement {
  return sprite(14, 34, (p) => {
    p.line(2, 33, 5, 28, C.m1);
    p.line(11, 33, 8, 28, C.m1);
    p.rect(5, 0, 4, 4, C.ink);
    p.rect(6, 1, 2, 2, C.w1);
    for (const y of [1, 3]) {
      p.px(4, y, C.m5);
      p.px(9, y, C.m5);
    }
    p.rect(5, 3, 4, 11, C.ink);
    p.rect(6, 3, 2, 11, C.w1);
    p.ellipse(7, 16, 5, 5, C.ink);
    p.ellipse(7, 25, 6, 6, C.ink);
    // a sunburst: dark on the edges, honey in the middle
    p.ellipse(7, 16, 4, 4, C.w2);
    p.ellipse(7, 25, 5, 5, C.w2);
    p.ellipse(7, 16, 3, 3, C.w4);
    p.ellipse(7, 25, 4, 4, C.w4);
    p.ellipse(7, 25, 2, 3, C.w5);
    p.ellipse(7, 16, 1, 2, C.w5);
    p.v(7, 3, 25, C.pa1);
    p.ellipse(7, 20, 2, 2, C.ink);
    p.rect(4, 27, 7, 2, C.w0);
    p.h(5, 27, 5, C.w1);
    p.px(3, 24, C.w6);
    p.px(3, 15, C.w6);
  });
}

export function fan(): HTMLCanvasElement {
  return sprite(16, 36, (p) => {
    p.ellipse(8, 33, 6, 2, C.ink);
    p.ellipse(8, 33, 5, 1, C.m3);
    p.h(4, 33, 8, C.m4);
    p.px(6, 33, C.r3);
    p.px(9, 33, C.g4);
    p.rect(6, 14, 4, 19, C.ink);
    p.rect(7, 14, 2, 19, C.m4);
    p.v(7, 14, 19, C.m5);
    p.rect(5, 13, 6, 3, C.m2);
    p.ellipse(8, 8, 7, 7, C.ink);
    p.ellipse(8, 8, 6, 6, C.m4);
    p.ellipse(8, 8, 5, 5, C.m1);
  });
}

/** Three blades turning behind the grill, around `x, y`. */
export function fanBlades(p: Pix, x: number, y: number, t: number): void {
  const a = t / 90;
  for (let i = 0; i < 3; i++) {
    const b = a + (i * 2 * Math.PI) / 3;
    p.line(x, y, x + Math.cos(b) * 4.5, y + Math.sin(b) * 4.5, C.b4);
    p.line(x, y, x + Math.cos(b + 0.45) * 4, y + Math.sin(b + 0.45) * 4, C.b3);
  }
  p.h(x - 5, y, 11, C.m3);
  p.v(x, y - 5, 11, C.m3);
  p.rect(x - 1, y - 1, 3, 3, C.m5);
  p.px(x, y, C.m2);
}

/** Anti-static mat under a group of desks. */
export function deskMat(p: Pix, x: number, y: number, w: number, h: number): void {
  p.rect(x, y, w, h, C.t0);
  p.rect(x + 1, y + 1, w - 2, h - 2, '#6c7794');
  p.frame(x + 2, y + 2, w - 4, h - 4, C.t1);
  for (const [cx, cy] of [[x + 4, y + 4], [x + w - 5, y + 4], [x + 4, y + h - 5], [x + w - 5, y + h - 5]] as const) {
    p.px(cx, cy, C.t3);
    p.px(cx + 1, cy + 1, C.t0);
  }
}

export function padBase(p: Pix, cx: number, cy: number): void {
  // hazard ring painted on the floor
  for (let i = 0; i < 96; i++) {
    const a = (i / 96) * Math.PI * 2;
    const c = Math.floor(i / 6) % 2 ? C.ink2 : C.y3;
    p.px(cx + Math.round(Math.cos(a) * 18), cy + Math.round(Math.sin(a) * 14), c);
    p.px(cx + Math.round(Math.cos(a) * 19), cy + Math.round(Math.sin(a) * 15), c);
  }
  p.ellipse(cx, cy, 15, 11, C.ink);
  p.ellipse(cx, cy, 14, 10, C.m2);
  p.ellipse(cx, cy - 1, 13, 9, C.m3);
  p.ellipse(cx, cy, 11, 8, C.ink2);
  p.ellipse(cx, cy, 10, 7, C.b0);
  p.ellipse(cx, cy, 7, 5, C.b1);
  p.ellipse(cx, cy, 3, 2, C.s2);
  for (const [dx, dy] of [[0, -9], [13, 0], [0, 9], [-13, 0]] as const) p.px(cx + dx, cy + dy, C.m5);
}

/** Rotating lights and pulsing core of the teleporter pad. */
export function padGlow(p: Pix, cx: number, cy: number, t: number, boost: number): void {
  for (let i = 0; i < 8; i++) {
    const a = t / (boost > 0 ? 250 : 900) + (i * Math.PI) / 4;
    p.px(cx + Math.round(Math.cos(a) * 9), cy + Math.round(Math.sin(a) * 6), i % 2 ? C.s4 : C.s5);
  }
  const pulse = (Math.sin(t / 400) + 1) / 2;
  p.ellipse(cx, cy, 2, 1, pulse > 0.5 || boost > 0 ? C.s4 : C.s3);
  if (boost > 0) p.ellipse(cx, cy, 2 + Math.round(boost * 6), 1 + Math.round(boost * 4), C.s5);
}

// ---------------------------------------------------------------- basement

/** A riveted steel lid in a frame, flush with the floor, 24 × 20. */
export function hatch(p: Pix, x: number, y: number): void {
  p.rect(x, y, 24, 20, C.ink);
  p.rect(x + 1, y + 1, 22, 18, C.m1);
  p.rect(x + 2, y + 2, 20, 16, C.m3);
  p.h(x + 2, y + 2, 20, C.m4);
  p.h(x + 2, y + 17, 20, C.m2);
  // tread plate: little raised dashes, every other one turned
  for (let j = 0; j < 4; j++) {
    for (let i = 0; i < 5; i++) {
      const [dx, dy] = [x + 4 + i * 4, y + 5 + j * 3];
      if ((i + j) % 2) p.h(dx, dy, 2, C.m5);
      else p.v(dx, dy - 1, 2, C.m5);
    }
  }
  for (const [dx, dy] of [[2, 2], [21, 2], [2, 17], [21, 17]] as const) p.px(x + dx, y + dy, C.m6);
  // hinges along the far edge, the pull ring along the near one
  for (const dx of [5, 16]) p.rect(x + dx, y, 3, 2, C.m0);
  p.rect(x + 10, y + 15, 4, 1, C.ink);
  p.px(x + 9, y + 14, C.ink);
  p.px(x + 14, y + 14, C.ink);
  p.h(x + 10, y + 14, 4, C.y2);
}

/** The hatch opened: the lid stands against its hinges and a ladder goes down into the dark. */
export function hatchOpen(p: Pix, x: number, y: number): void {
  p.rect(x + 1, y + 1, 22, 18, C.ink);
  p.rect(x + 2, y + 3, 20, 15, C.m0);
  for (const dx of [6, 17]) p.v(x + dx, y + 3, 15, C.w2);
  for (let ry = y + 5; ry < y + 18; ry += 4) p.h(x + 7, ry, 10, ry < y + 12 ? C.w4 : C.w3);
  // the lid seen edge on, standing up
  p.rect(x + 1, y - 3, 22, 3, C.m3);
  p.h(x + 1, y - 3, 22, C.m5);
}

/** Damp stone blocks for the basement wall, `h` pixels tall. */
export function stoneWall(p: Pix, w: number, h: number, seed: number): void {
  const r = rng(seed);
  p.rect(0, 0, w, h, C.m1);
  for (let row = 0; row * 8 < h - 2; row++) {
    const off = row % 2 ? 0 : -9;
    for (let x = off; x < w; x += 18) {
      p.rect(x + 1, row * 8 + 1, 16, 7, pick(r, [C.m2, C.m2, C.m3, C.shade]));
      p.h(x + 1, row * 8 + 1, 16, C.m3);
      p.h(x + 1, row * 8 + 7, 16, C.m1);
      if (r() < 0.35) p.px(x + 3 + Math.floor(r() * 12), row * 8 + 3 + Math.floor(r() * 3), C.m1);
    }
  }
  // a pipe along the top, with brackets
  p.rect(0, 9, w, 3, C.w2);
  p.h(0, 9, w, C.w4);
  p.h(0, 11, w, C.w1);
  for (let x = 30; x < w; x += 64) p.rect(x, 8, 2, 5, C.m0);
  // the skirting where wall meets floor
  p.h(0, h - 2, w, C.m0);
  p.h(0, h - 1, w, C.ink);
}

/** Poured concrete with cracks and joints. */
export function concreteFloor(p: Pix, x0: number, y0: number, w: number, h: number, seed: number): void {
  const r = rng(seed);
  const n = noise(seed + 1, 6);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const v = n(x / w, y / h) * 16 + BAYER[(y % 4) * 4 + (x % 4)]!;
      p.px(x0 + x, y0 + y, v < 10 ? C.m2 : v < 22 ? '#525c72' : C.m3);
    }
  }
  for (let x = 96; x < w; x += 96) p.v(x0 + x, y0, h, C.m1);
  for (let y = 80; y < h; y += 80) p.h(x0, y0 + y, w, C.m1);
  for (let i = 0; i < 9; i++) {
    let [cx, cy] = [x0 + Math.floor(r() * w), y0 + Math.floor(r() * h)];
    for (let k = 0; k < 6 + Math.floor(r() * 8); k++) {
      p.px(cx, cy, C.m1);
      cx += r() < 0.5 ? 1 : -1;
      cy += r() < 0.7 ? 1 : 0;
    }
  }
}

/** A ladder coming down from a square opening in the ceiling, `h` tall, 24 wide. */
export function ceilingLadder(p: Pix, x: number, h: number): void {
  p.rect(x - 2, 0, 28, 4, C.ink);
  p.rect(x, 0, 24, 3, C.y1);
  for (const dx of [5, 18]) {
    p.v(x + dx, 0, h, C.w1);
    p.v(x + dx + 1, 0, h, C.w3);
  }
  for (let y = 4; y < h - 1; y += 5) {
    p.h(x + 7, y, 11, C.w4);
    p.h(x + 7, y + 1, 11, C.w2);
  }
}

/** A cabinet with a terminal screen, for a background command: 32 × 36. */
export function terminalCabinet(): HTMLCanvasElement {
  return sprite(32, 36, (p) => {
    p.rect(0, 0, 32, 36, C.ink);
    p.rect(1, 1, 30, 34, C.m2);
    p.h(1, 1, 30, C.m4);
    p.v(1, 1, 34, C.m3);
    p.v(30, 1, 34, C.m1);
    // screen bezel
    p.rect(4, 4, 24, 15, C.m0);
    p.rect(5, 5, 22, 13, C.s0);
    // vents and a keyboard ledge
    for (let y = 23; y < 31; y += 2) p.h(5, y, 12, C.m1);
    p.rect(20, 22, 8, 4, C.m1);
    p.h(20, 22, 8, C.m3);
    p.rect(2, 33, 5, 2, C.m0);
    p.rect(25, 33, 5, 2, C.m0);
  });
}

/** A cabinet with a round gauge and an aerial, for a monitor: 32 × 36. */
export function monitorCabinet(): HTMLCanvasElement {
  return sprite(32, 36, (p) => {
    p.rect(0, 8, 32, 28, C.ink);
    p.rect(1, 9, 30, 26, C.g1);
    p.h(1, 9, 30, C.g3);
    p.v(1, 9, 26, C.g2);
    p.v(30, 9, 26, C.g0);
    // aerial
    p.v(24, 0, 9, C.m4);
    p.rect(22, 0, 5, 2, C.r2);
    p.ellipse(11, 20, 7, 7, C.ink);
    p.ellipse(11, 20, 6, 6, C.pa2);
    for (let i = 0; i < 5; i++) {
      const a = Math.PI + (i / 4) * Math.PI;
      p.px(11 + Math.round(Math.cos(a) * 5), 20 + Math.round(Math.sin(a) * 5), C.ink2);
    }
    p.rect(21, 14, 7, 5, C.s0);
    for (let y = 26; y < 32; y += 2) p.h(20, y, 8, C.g0);
    p.rect(2, 33, 5, 2, C.ink);
    p.rect(25, 33, 5, 2, C.ink);
  });
}

/** What a basement machine at (x, y) shows: scrolling output or a swinging needle while it runs, then how it ended. */
export function machineFace(p: Pix, x: number, y: number, kind: 'shell' | 'monitor', state: 'run' | 'ok' | 'fail', seed: number, t: number): void {
  if (kind === 'shell') {
    const [sx, sy] = [x + 5, y + 5];
    if (state !== 'run') return mark(p, sx + 7, sy + 3, state);
    const scroll = Math.floor(t / 300);
    for (let row = 0; row < 5; row++) {
      const r = rng(seed * 977 + scroll + row);
      p.h(sx + 1, sy + 1 + row * 2 + (row > 2 ? 1 : 0), 3 + Math.floor(r() * 16), row === 4 ? C.s5 : C.s4);
    }
    if (Math.floor(t / 400) % 2) p.rect(sx + 18, sy + 10, 2, 2, C.s5);
    return;
  }
  const [cx, cy] = [x + 11, y + 20];
  const a = state === 'run' ? Math.PI * 1.5 + Math.sin(t / 500 + seed) * 1.1 : state === 'ok' ? Math.PI * 1.85 : Math.PI * 1.15;
  p.line(cx, cy, cx + Math.cos(a) * 4, cy + Math.sin(a) * 4, state === 'fail' ? C.r2 : C.ink);
  p.px(cx, cy, C.r2);
  if (state !== 'run') return mark(p, x + 21, y + 13, state);
  if (Math.floor(t / 600) % 2) p.px(x + 24, y, C.r4);
  for (let i = 0; i < 6; i++) p.px(x + 22 + i, y + 16 + Math.round(Math.sin(t / 200 + i + seed) * 1.5), C.s4);
}

/** A check or a cross, 7 × 6, for a finished machine. */
function mark(p: Pix, x: number, y: number, state: 'ok' | 'fail'): void {
  const rows = state === 'ok' ? ['......k', '.....k.', 'k...k..', '.k.k...', '..k....', '.......'] : ['k....k.', '.k..k..', '..kk...', '..kk...', '.k..k..', 'k....k.'];
  p.map(x, y, rows, { k: state === 'ok' ? C.g4 : C.r3 });
}

// ---------------------------------------------------------------- biomes

/** A copy of a sprite with some palette colors swapped, `#rrggbb` to `#rrggbb`: one piece drawn in another biome's materials. */
export function recolor(src: HTMLCanvasElement, tones: Readonly<Record<string, string>>): HTMLCanvasElement {
  const rgb = (hex: string) => parseInt(hex.slice(1), 16);
  const swap = new Map(Object.entries(tones).map(([a, b]) => [rgb(a), rgb(b)]));
  return sprite(src.width, src.height, (p) => {
    if (!src.width || !src.height) return;
    const img = src.getContext('2d')!.getImageData(0, 0, src.width, src.height);
    const d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      const to = swap.get((d[i]! << 16) | (d[i + 1]! << 8) | d[i + 2]!);
      if (to !== undefined) [d[i], d[i + 1], d[i + 2]] = [to >> 16, (to >> 8) & 255, to & 255];
    }
    p.ctx.putImageData(img, 0, 0);
  });
}

/** Grass, sand or rock: three dithered tones over value noise, with specks. */
function ground(tones: readonly [string, string, string], specks: readonly string[], density: number) {
  return (p: Pix, x0: number, y0: number, w: number, h: number, seed: number): void => {
    const r = rng(seed);
    const n = noise(seed + 1, 8);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const v = n(x / w, y / h) * 16 + BAYER[(y % 4) * 4 + (x % 4)]!;
        p.px(x0 + x, y0 + y, v < 11 ? tones[0] : v < 21 ? tones[1] : tones[2]);
      }
    }
    for (let i = 0; i < w * h * density; i++) {
      const [x, y] = [x0 + Math.floor(r() * w), y0 + Math.floor(r() * h)];
      const c = pick(r, specks);
      p.px(x, y, c);
      // grass blades and pebbles get a second pixel
      if (r() < 0.5) p.px(x, y - 1, c);
    }
  };
}
export const grassFloor = ground([C.g2, C.g3, '#529e47'], [C.g4, C.g5, C.g1, C.y3], 0.02);
export const sandFloor = ground(['#d2ad6c', '#dfbe82', '#ead096'], ['#c29a58', C.pa3, '#b98f4e'], 0.012);
export const rockFloor = ground([C.m1, '#3a4152', C.m2], [C.m0, C.m3, C.shade], 0.015);

/** A forest edge: canopy above, trunks and undergrowth below. */
export function forestWall(p: Pix, w: number): void {
  const r = rng(71);
  const n = noise(72, 24);
  for (let y = 0; y < 32; y++) {
    for (let x = 0; x < w; x++) {
      const v = n(x / w, y / 64) * 16 + BAYER[(y % 4) * 4 + (x % 4)]! - y / 3;
      p.px(x, y, v < 4 ? C.g0 : v < 12 ? C.g1 : C.g2);
    }
  }
  for (let x = 4; x < w; x += 18 + Math.floor(r() * 14)) {
    p.rect(x, 14, 4, 18, C.w1);
    p.v(x + 1, 14, 18, C.w2);
  }
  for (let i = 0; i < w / 3; i++) p.px(Math.floor(r() * w), Math.floor(r() * 14), pick(r, [C.g3, C.g4]));
  for (let x = 0; x < w; x += 6) p.ellipse(x + 3, 30, 4, 2 + Math.floor(r() * 2), pick(r, [C.g2, C.g3]));
}

/** Leaves around a gap in the canopy where the sky shows. */
export function leafFrame(p: Pix, x: number, y: number): void {
  const r = rng(x);
  for (let i = 0; i < 70; i++) {
    const side = r() < 0.5;
    const lx = side ? x + Math.floor(r() * 32) : x + (r() < 0.5 ? 0 : 31) + Math.floor(r() * 3) - 1;
    const ly = side ? y + (r() < 0.5 ? 0 : 21) + Math.floor(r() * 3) - 1 : y + Math.floor(r() * 22);
    p.px(lx, ly, pick(r, [C.g2, C.g3, C.g4]));
  }
}

/** The plank wall of a beach shack under a straw fringe. */
export function shackWall(p: Pix, w: number): void {
  const r = rng(81);
  for (let x = 0; x < w; x += 6) {
    p.rect(x, 0, 6, 32, pick(r, ['#bfb092', '#cfc1a2', '#b3a385']));
    p.v(x, 0, 32, '#8a7a66');
    for (let k = 0; k < 2; k++) p.px(x + 2 + Math.floor(r() * 3), 8 + Math.floor(r() * 20), '#a08f76');
  }
  p.rect(0, 0, w, 4, C.y1);
  for (let x = 0; x < w; x += 2) p.v(x, 4, 1 + ((x * 7) % 5 > 1 ? 2 : 1), x % 4 ? C.y2 : C.y1);
  p.h(0, 30, w, '#8a7a66');
  p.h(0, 31, w, '#5e5244');
}

/** A bare rock face with veins of crystal. */
export function caveWall(p: Pix, w: number): void {
  const r = rng(91);
  const n = noise(92, 20);
  for (let y = 0; y < 32; y++) {
    for (let x = 0; x < w; x++) {
      const v = n(x / w, y / 40) * 16 + BAYER[(y % 4) * 4 + (x % 4)]!;
      p.px(x, y, v < 9 ? C.m0 : v < 20 ? C.m1 : C.shade);
    }
  }
  for (let i = 0; i < 9; i++) {
    const [x, y] = [Math.floor(r() * w), 8 + Math.floor(r() * 18)];
    p.v(x, y - 2, 3, C.p3);
    p.v(x + 1, y - 1, 2, C.b4);
    p.px(x, y - 2, C.pk2);
  }
  p.h(0, 31, w, C.ink);
}

/** Round logs stacked into a cabin wall. */
export function logWall(p: Pix, w: number): void {
  for (let y = 0; y < 30; y += 5) {
    p.rect(0, y, w, 5, C.w2);
    p.h(0, y, w, C.w3);
    p.h(0, y + 1, w, C.w3);
    p.h(0, y + 4, w, C.w0);
    for (let x = (y * 13) % 37; x < w; x += 37) p.px(x, y + 2, C.w1);
  }
  p.rect(0, 30, w, 2, C.w1);
}

/** A window frame around a 28 × 16 pane at `x, y`, its sill under snow. */
export function snowyFrame(p: Pix, x: number, y: number): void {
  p.box(x - 3, y - 3, 34, 22, C.w3, C.w0);
  p.rect(x - 4, y + 16, 36, 3, C.pa3);
  p.h(x - 4, y + 18, 36, C.t3);
  p.ellipse(x + 6, y + 16, 4, 1, C.white);
}

/** Flakes falling behind a window, drawn every frame. */
export function snowfall(p: Pix, x: number, y: number, w: number, h: number, t: number): void {
  for (let i = 0; i < 9; i++) {
    const fy = Math.floor(t / (60 + i * 9) + i * 7) % h;
    const fx = (i * 11 + Math.round(Math.sin(t / 900 + i) * 2) + w) % w;
    p.px(x + fx, y + fy, i % 3 ? C.white : C.t4);
  }
}

const PETALS = [C.pk, C.pk2, C.white];
const FALLING = [C.y2, '#c0621c', C.r2];

/** The season seen through a window: drifting blossom petals, falling leaves, or snow and frost on the glass. */
export function seasonGlass(p: Pix, x: number, y: number, w: number, h: number, season: string, t: number): void {
  if (season === 'winter') {
    snowfall(p, x, y, w, h, t);
    // frost creeps in from the corners of the pane
    for (let j = 0; j < 4; j++) {
      for (let i = 0; i < 4 - j; i++) {
        const c = (i + j) % 2 ? C.t4 : C.white;
        p.px(x + i, y + h - 1 - j, c);
        p.px(x + w - 1 - i, y + h - 1 - j, c);
      }
    }
    return;
  }
  const colors = season === 'spring' ? PETALS : season === 'autumn' ? FALLING : undefined;
  if (!colors) return;
  for (let i = 0; i < 5; i++) {
    // slow and swaying, carried across by the wind
    const fy = Math.floor(t / (110 + i * 23) + i * 5) % h;
    const fx = (i * 13 + Math.floor(t / (300 + i * 40)) + Math.round(Math.sin(t / 500 + i) * 2) + w) % w;
    const c = colors[i % colors.length]!;
    p.px(x + fx, y + fy, c);
    if (season === 'autumn' && fx + 1 < w) p.px(x + fx + 1, y + fy, c);
  }
}

/** A way out with no door: a dark passage under rock or between trees. */
export function archway(p: Pix, x: number, y: number, rim: string): void {
  p.rect(x, y + 4, 24, 24, rim);
  p.ellipse(x + 12, y + 6, 12, 5, rim);
  p.rect(x + 3, y + 8, 18, 20, C.ink);
  p.ellipse(x + 12, y + 8, 9, 4, C.ink);
  p.dither(x + 4, y + 22, 16, 6, C.ink2);
}

/** Flickering flames, `w` wide at the base, drawn every frame. */
export function flame(p: Pix, x: number, y: number, w: number, t: number): void {
  for (let i = 0; i < w; i++) {
    const h = 2 + Math.round((Math.sin(t / 90 + i * 1.9) + 1) * 1.5) + (i > 0 && i < w - 1 ? 2 : 0);
    p.v(x + i, y - h, h, C.r3);
    p.v(x + i, y - h + 2, Math.max(0, h - 2), C.y3);
    if (h > 4) p.px(x + i, y - 1, C.y4);
  }
}

/** Crossed logs on a ring of stones, under the fire `flame` draws. */
export function campfire(): HTMLCanvasElement {
  return sprite(16, 10, (p) => {
    for (let i = 0; i < 8; i++) p.ellipse(1 + i * 2, 8, 1, 1, i % 2 ? C.m3 : C.m4);
    p.line(1, 7, 14, 3, C.w1);
    p.line(1, 3, 14, 7, C.w2);
    p.line(2, 7, 14, 4, C.w3);
    p.rect(5, 4, 6, 3, C.ink2);
  });
}

/** A fir in tiers, snow-capped in the snow. */
export function fir(seed: number, snowy: boolean): HTMLCanvasElement {
  return sprite(20, 32, (p) => {
    const r = rng(seed);
    p.rect(9, 25, 3, 6, C.w1);
    for (let k = 0; k < 4; k++) {
      const top = 2 + k * 6;
      const half = 3 + k * 2 + Math.floor(r() * 2);
      for (let j = 0; j < 8; j++) {
        const hw = Math.round((half * j) / 7);
        p.h(10 - hw, top + j, hw * 2 + 1, j === 7 ? C.g1 : C.g2);
        p.px(10 - hw, top + j, C.g3);
      }
      if (snowy) p.h(10 - Math.round(half * 0.6), top + 4, Math.round(half * 1.2) + 1, C.pa3);
    }
    if (snowy) p.px(10, 2, C.white);
  });
}

/** An A-frame tent with its flap open, 32 × 36. */
export function tent(): HTMLCanvasElement {
  return sprite(32, 36, (p) => {
    for (let j = 0; j < 28; j++) {
      const hw = Math.round((j * 15) / 27);
      p.h(16 - hw, 8 + j, hw * 2 + 1, C.y2);
      p.px(16 - hw, 8 + j, C.y1);
      p.px(16 + hw, 8 + j, C.ink);
    }
    for (let j = 10; j < 28; j++) p.h(16 - Math.round(((j - 10) * 6) / 17), 8 + j, Math.round(((j - 10) * 6) / 17) + 1, C.ink2);
    p.line(16, 4, 16, 8, C.w1);
    p.h(0, 35, 32, C.w1);
  });
}

/** A rolled-out sleeping bag, 18 × 12. */
export function sleepingBag(p: Pix, x: number, y: number, base: string, dark: string): void {
  p.box(x, y, 18, 12, base, C.ink);
  p.rect(x + 1, y + 1, 5, 10, C.pa2);
  p.v(x + 6, y + 1, 10, dark);
  p.h(x + 7, y + 6, 10, dark);
}

/** A bamboo torch, its flame drawn by `flame`, 12 × 38. */
export function torch(): HTMLCanvasElement {
  return sprite(12, 38, (p) => {
    p.rect(5, 8, 3, 30, C.y1);
    for (let y = 12; y < 38; y += 7) p.h(5, y, 3, C.w2);
    p.rect(3, 5, 7, 4, C.w2);
    p.h(3, 5, 7, C.w4);
  });
}

/** A palm leaning over its trunk, 28 × 44. */
export function palm(): HTMLCanvasElement {
  return sprite(28, 44, (p) => {
    for (let j = 0; j < 32; j++) {
      const x = 12 + Math.round(Math.sin(j / 12) * 3);
      p.h(x, 12 + j, 4, j % 4 ? C.w4 : C.w3);
    }
    for (const [dx, dy] of [[-12, 4], [12, 4], [-9, -2], [9, -2], [-13, 9], [13, 9]] as const) {
      p.line(14, 11, 14 + dx, 11 + dy, C.g3);
      p.line(14, 12, 14 + dx, 12 + dy, C.g2);
    }
    p.ellipse(14, 11, 3, 2, C.g4);
    p.rect(12, 13, 2, 2, C.w2);
    p.rect(15, 13, 2, 2, C.w2);
  });
}

/** A striped parasol over a cool box, 32 × 36. */
export function parasol(): HTMLCanvasElement {
  return sprite(32, 36, (p) => {
    p.v(16, 6, 30, C.m4);
    for (let j = 0; j < 9; j++) {
      const hw = 4 + j * 1.4;
      for (let i = -hw; i <= hw; i++) p.px(16 + i, 1 + j, Math.floor((i + 32) / 4) % 2 ? C.r3 : C.pa3);
    }
    p.h(3, 10, 27, C.r2);
    p.box(20, 26, 11, 10, C.b3, C.ink);
    p.h(21, 27, 9, C.pa3);
  });
}

/** Two striped towels laid on the sand where the lounge's rug would be. */
export function towels(p: Pix, x: number, y: number): void {
  for (const [tx, ty, a, b] of [[10, 8, C.b2, C.y3], [56, 28, C.r3, C.pa3]] as const) {
    p.box(x + tx, y + ty, 34, 40, a, C.ink);
    for (let j = 4; j < 38; j += 6) p.rect(x + tx + 1, y + ty + j, 32, 2, b);
  }
}

/** An iron lantern hanging from a post, 12 × 38. */
export function lantern(): HTMLCanvasElement {
  return sprite(12, 38, (p) => {
    p.rect(2, 34, 8, 4, C.m1);
    p.rect(5, 2, 2, 33, C.w1);
    p.h(5, 3, 7, C.w1);
    p.v(10, 3, 3, C.m3);
    p.box(7, 6, 5, 7, C.y3, C.m0);
    p.px(9, 8, C.y4);
  });
}

/** A cluster of glowing crystals, 20 × 32. */
export function crystals(seed: number): HTMLCanvasElement {
  return sprite(20, 32, (p) => {
    const r = rng(seed);
    p.ellipse(10, 29, 9, 2, C.m1);
    for (const [x, h] of [[4, 10], [9, 20], [14, 13], [7, 7], [12, 9]] as const) {
      const tall = h + Math.floor(r() * 4);
      p.rect(x, 29 - tall, 3, tall, C.p2);
      p.v(x, 29 - tall, tall, C.p3);
      p.px(x + 1, 28 - tall, C.pk2);
      p.v(x + 2, 30 - tall, tall - 1, C.p1);
    }
  });
}

/** A stone hearth, its fire drawn by `flame`, 32 × 36. */
export function fireplace(): HTMLCanvasElement {
  return sprite(32, 36, (p) => {
    const r = rng(5);
    for (let y = 0; y < 36; y += 4) for (let x = (y / 4) % 2 ? -4 : 0; x < 32; x += 8) p.box(x, y, 8, 4, pick(r, [C.m3, C.m4, '#7e8aa4']), C.m1);
    p.rect(0, 2, 32, 2, C.w2);
    p.rect(6, 16, 20, 20, C.ink);
    p.ellipse(16, 16, 10, 4, C.ink);
    p.rect(9, 31, 14, 3, C.w1);
    p.rect(2, 34, 28, 2, C.m2);
  });
}
