/** The lab layout: background, furniture, workstations with their slots, and lighting. */
import type { Weather } from '../core/weather.ts';
import type { Activity } from '../shared/protocol.ts';
import * as art from './art.ts';
import { BAYER, C, type Pix } from './pix.ts';

export const TILE = 16;
export const COLS = 30;
export const ROWS = 17;
export const W = COLS * TILE;
export const H = ROWS * TILE;
/** The wooden library side ends here, the tiled lab side starts. */
const WOOD_END = 160;
const WINDOWS = [112, 260] as const;
const CLOCK = [158, 11] as const;

/** Facing directions, in the row order of the sprite sheets. */
export const DIR = { down: 0, downRight: 1, right: 2, upRight: 3, up: 4, upLeft: 5, left: 6, downLeft: 7 } as const;
export type Dir = (typeof DIR)[keyof typeof DIR];

export interface Slot {
  x: number;
  y: number;
  face: Dir;
}

export interface Light {
  x: number;
  y: number;
  r: number;
  /** `r, g, b` channels. */
  rgb: string;
  a: number;
}

export interface Piece {
  name?: string;
  activity?: Activity;
  sprite?: HTMLCanvasElement;
  x: number;
  y: number;
  w: number;
  h: number;
  /** Drawn with the wall or the floor instead of being depth sorted. */
  layer?: 'wall' | 'floor';
  shadow?: 'box' | 'round';
  /** Blocked tiles, inclusive: [col0, row0, col1, row1]. */
  solid?: readonly [number, number, number, number];
  slots: Slot[];
  lights?: Light[];
  animate?(p: Pix, t: number, busy: boolean): void;
}

const up = (x: number, y: number): Slot => ({ x, y, face: DIR.up });
const cols = (x: number, w: number) => [x >> 4, (x + w - 1) >> 4] as const;
const WARM = '255, 206, 140';
const SCREEN = '90, 255, 210';

function furniture(): Piece[] {
  const list: Piece[] = [];
  [8, 40, 72].forEach((x, i) => {
    const [c0, c1] = cols(x, 32);
    list.push({ name: 'Library', activity: 'reading', sprite: art.bookshelf(11 + i * 7), x, y: 4, w: 32, h: 44, solid: [c0, 2, c1, 2], slots: [up(x + 16, 58)] });
  });
  list.push({
    name: 'Reading table',
    activity: 'reading',
    sprite: art.readingTable(),
    x: 40,
    y: 88,
    w: 32,
    h: 24,
    shadow: 'round',
    solid: [2, 6, 4, 6],
    slots: [{ x: 24, y: 104, face: DIR.right }, { x: 88, y: 104, face: DIR.left }, up(56, 122)],
    lights: [{ x: 65, y: 96, r: 34, rgb: WARM, a: 0.5 }],
  });
  list.push({ sprite: art.plant(3), x: 140, y: 16, w: 20, h: 32, shadow: 'round', solid: [8, 2, 9, 2], slots: [] });
  list.push({
    name: 'Whiteboard',
    activity: 'planning',
    layer: 'wall',
    x: 200,
    y: 4,
    w: 48,
    h: 28,
    slots: [up(214, 46), up(234, 46)],
    animate(p, t, busy) {
      if (!busy) return;
      // a marker stroke growing across the board, then a fresh line
      const k = Math.floor(t / 90) % 32;
      const row = Math.floor(t / 2880) % 2;
      p.h(205, 23 + row * 2, Math.min(k, 21), C.b2);
      if (k < 21) p.px(205 + k, 22 + row * 2, C.r3);
    },
  });
  list.push({ name: 'Door', layer: 'wall', x: 168, y: 4, w: 24, h: 28, slots: [{ x: 180, y: 40, face: DIR.down }] });
  const rack = art.rack();
  [300, 332, 364].forEach((x, i) => {
    const [c0, c1] = cols(x, 24);
    list.push({
      name: 'Server rack',
      activity: 'running',
      sprite: rack,
      x,
      y: 4,
      w: 24,
      h: 44,
      solid: [c0, 2, c1, 2],
      slots: [up(x + 12, 58)],
      lights: [{ x: x + 12, y: 26, r: 22, rgb: '80, 255, 170', a: 0.22 }],
      animate: (p, t, busy) => art.rackLights(p, x, 4, i + 1, t, busy),
    });
  });
  list.push({
    name: 'Coffee corner',
    sprite: art.coffeeCorner(),
    x: 428,
    y: 12,
    w: 32,
    h: 36,
    solid: [26, 2, 28, 2],
    slots: [],
    lights: [{ x: 445, y: 18, r: 10, rgb: '255, 110, 90', a: 0.35 }],
    animate: (p, t) => art.steam(p, 437, 12, t),
  });
  list.push({ name: 'Water cooler', sprite: art.waterCooler(), x: 461, y: 16, w: 14, h: 32, solid: [28, 2, 29, 2], slots: [], animate: (p, t) => art.bubbles(p, 461, 16, t) });
  const seats = [art.chair(C.b2, C.b1, C.b3), art.chair(C.r2, C.r1, C.r3), art.chair(C.g3, C.g2, C.g4)];
  let seed = 40;
  for (const y of [70, 134]) {
    for (const x of [176, 224, 272]) {
      const s = seed++;
      const [c0, c1] = cols(x, 32);
      const row = (y + 25) >> 4;
      list.push({
        name: 'Desk',
        activity: 'writing',
        sprite: art.desk(s),
        x,
        y,
        w: 32,
        h: 26,
        solid: [c0, row, c1, row],
        slots: [up(x + 16, y + 38)],
        lights: [{ x: x + 16, y: y + 9, r: 20, rgb: SCREEN, a: 0.3 }],
        animate: (p, t, busy) => art.deskScreen(p, x, y, s, t, busy),
      });
      list.push({ sprite: seats[s % 3], x: x + 9, y: y + 30, w: 14, h: 13, shadow: 'round', slots: [] });
    }
    list.push({ sprite: art.bin(), x: 308, y: y + 14, w: 10, h: 12, shadow: 'round', slots: [] });
  }
  list.push({
    name: 'Map table',
    activity: 'searching',
    sprite: art.mapTable(9),
    x: 336,
    y: 114,
    w: 48,
    h: 30,
    solid: [21, 7, 23, 8],
    slots: [{ x: 326, y: 132, face: DIR.right }, { x: 394, y: 132, face: DIR.left }, up(360, 154), { x: 360, y: 104, face: DIR.down }],
    animate(p, t, busy) {
      if (!busy) return;
      // a ping spreading from the marked spot
      const k = (t / 700) % 1;
      const r = 1 + Math.floor(k * 5);
      for (const [dx, dy] of [[-r, 0], [r, 0], [0, -r], [0, r]] as const) p.px(370 + dx, 124 + dy, k < 0.6 ? C.y4 : C.y2);
    },
  });
  list.push({
    name: 'Radio station',
    activity: 'browsing',
    sprite: art.radio(),
    x: 420,
    y: 88,
    w: 32,
    h: 40,
    solid: [26, 7, 28, 7],
    slots: [up(428, 138), up(446, 138)],
    lights: [{ x: 441, y: 104, r: 14, rgb: SCREEN, a: 0.3 }],
    animate: (p, t, busy) => art.radioLights(p, 420, 88, t, busy),
  });
  list.push({
    name: 'Workbench',
    activity: 'tooling',
    sprite: art.workbench(4),
    x: 392,
    y: 180,
    w: 48,
    h: 28,
    solid: [24, 12, 27, 12],
    slots: [up(404, 218), up(428, 218)],
    animate(p, t, busy) {
      if (!busy) return;
      // sparks flying off the vise
      const frame = Math.floor(t / 80);
      for (let i = 0; i < 4; i++) {
        const h = (frame * 7 + i * 13) % 17;
        p.px(394 + (h % 9), 181 - (h % 5) - (i % 2), i % 2 ? C.y4 : C.y3);
      }
    },
  });
  list.push({
    name: 'Help desk',
    activity: 'waiting',
    sprite: art.counter(),
    x: 216,
    y: 208,
    w: 48,
    h: 24,
    solid: [13, 14, 16, 14],
    slots: [up(228, 244), up(240, 244), up(252, 244)],
    animate(p, t, busy) {
      if (!busy || Math.floor(t / 250) % 4 > 1) return;
      // the service bell rings
      p.px(235, 211, C.y4);
      p.px(234, 209, C.y4);
      p.px(245, 211, C.y4);
      p.px(246, 209, C.y4);
      p.px(240, 207, C.y4);
    },
  });
  list.push({
    name: 'Meditation corner',
    activity: 'thinking',
    sprite: art.bonsaiTable(),
    x: 310,
    y: 226,
    w: 20,
    h: 20,
    shadow: 'round',
    solid: [19, 15, 20, 15],
    // the cushions on the tatami, painted with the background
    slots: [{ x: 296, y: 248, face: DIR.down }, { x: 344, y: 248, face: DIR.down }],
    lights: [{ x: 328, y: 230, r: 14, rgb: WARM, a: 0.45 }],
    animate: (p, t, busy) => art.steam(p, 328, 229, t, busy ? 10 : 5),
  });
  list.push({
    name: 'Teleporter',
    activity: 'delegating',
    layer: 'floor',
    x: 305,
    y: 189,
    w: 31,
    h: 23,
    slots: [{ x: 296, y: 202, face: DIR.right }, { x: 344, y: 202, face: DIR.left }],
    lights: [{ x: 320, y: 200, r: 30, rgb: '90, 230, 255', a: 0.4 }],
    animate: (p, t, busy) => art.padGlow(p, 320, 200, t, busy ? (t / 700) % 1 : 0),
  });
  list.push({
    name: 'Cushions',
    activity: 'sleeping',
    layer: 'floor',
    x: 20,
    y: 196,
    w: 82,
    h: 30,
    slots: [{ x: 29, y: 204, face: DIR.down }, { x: 61, y: 222, face: DIR.down }, { x: 93, y: 204, face: DIR.down }],
  });
  list.push({
    name: 'Lounge',
    activity: 'idle',
    layer: 'floor',
    x: 12,
    y: 168,
    w: 104,
    h: 72,
    slots: [{ x: 34, y: 184, face: DIR.downRight }, { x: 76, y: 186, face: DIR.down }, { x: 104, y: 228, face: DIR.left }, { x: 36, y: 232, face: DIR.right }],
  });
  list.push({ sprite: art.floorLamp(), x: 4, y: 122, w: 12, h: 38, shadow: 'round', solid: [0, 9, 0, 9], slots: [], lights: [{ x: 10, y: 136, r: 48, rgb: WARM, a: 0.55 }] });
  list.push({ sprite: art.plant(21), x: 452, y: 236, w: 20, h: 32, shadow: 'round', solid: [28, 16, 29, 16], slots: [] });
  list.push({ sprite: art.plant(8), x: 162, y: 236, w: 20, h: 32, shadow: 'round', solid: [10, 16, 11, 16], slots: [] });
  return list;
}

function background(pieces: readonly Piece[]): HTMLCanvasElement {
  return art.sprite(W, H, (p) => {
    art.woodFloor(p, 0, 32, WOOD_END, H - 32, 11);
    art.labFloor(p, WOOD_END, 32, W - WOOD_END, H - 32, 7);
    art.deskMat(p, 168, 62, 144, 124);
    p.rect(WOOD_END - 1, 32, 2, H - 32, C.m3);
    p.v(WOOD_END - 1, 32, H - 32, C.m4);
    art.wall(p, W);
    for (const x of WINDOWS) art.windowFrame(p, x, 4);
    art.clockFace(p, CLOCK[0], CLOCK[1]);
    art.door(p, 168, 4);
    art.whiteboard(p, 200, 4, 5);
    art.badgeCase(p, 398, 8);
    for (const x of [300, 332, 364]) art.cables(p, x);
    art.doorMat(p, 166, 33);
    art.rug(p, 12, 168, 104, 72);
    art.cushion(p, 20, 196, C.r3, C.r2, C.r4);
    art.cushion(p, 52, 214, C.b3, C.b2, C.b4);
    art.cushion(p, 84, 196, C.y3, C.y2, C.y4);
    art.padBase(p, 320, 200);
    art.tatami(p, 281, 232);
    art.cushion(p, 287, 240, C.p2, C.p1, C.p3);
    art.cushion(p, 335, 240, C.p2, C.p1, C.p3);
    // the wall casts a soft shadow on the floor
    p.rect(0, 32, W, 2, 'rgba(10, 8, 24, 0.3)');
    p.h(0, 34, W, 'rgba(10, 8, 24, 0.14)');
    for (const piece of pieces) {
      if (!piece.sprite) continue;
      const bottom = piece.y + piece.h;
      if (piece.shadow === 'round') p.ellipse(piece.x + (piece.w >> 1), bottom - 1, (piece.w >> 1) - 2, 2, 'rgba(10, 8, 24, 0.28)');
      else art.contactShadow(p.ctx, piece.x, bottom - 1, piece.w);
    }
    art.roomEdges(p, W, H);
  });
}

/** 0 in daylight, 1 at night, in between at dawn and dusk. */
export function darkness(date: Date): number {
  const h = date.getHours() + date.getMinutes() / 60;
  if (h < 6.5 || h >= 20) return 1;
  if (h < 8) return (8 - h) / 1.5;
  if (h < 18) return 0;
  return (h - 18) / 2;
}

const mix = (a: readonly number[], b: readonly number[], k: number) => a.map((v, i) => Math.round(v + (b[i]! - v) * k));

/** The whole lab dims through pink at dawn or orange at dusk into night blue. */
function tint(dark: number, dawn: boolean): string {
  const low = dawn ? [255, 210, 222] : [255, 198, 156];
  const c = dark < 0.5 ? mix([255, 255, 255], low, dark * 2) : mix(low, [84, 94, 162], dark * 2 - 1);
  return `rgb(${c.join(', ')})`;
}

/** Daylight shafts at full strength of each weather: brighter in sunshine, dimmer under clouds or haze. */
const SHAFTS: Record<Weather['kind'], number> = { clear: 0, sun: 0.8, rain: -0.7, sand: -0.3 };
/** Rain dims the room toward blue-grey, sand warms it toward amber: multiply colors from none to full in 16 steps. */
const WEATHER_TINT: Partial<Record<Weather['kind'], readonly string[]>> = {
  rain: Array.from({ length: 17 }, (_, i) => `rgb(${mix([255, 255, 255], [208, 216, 238], i / 16).join(', ')})`),
  sand: Array.from({ length: 17 }, (_, i) => `rgb(${mix([255, 255, 255], [255, 236, 198], i / 16).join(', ')})`),
};
const MOTE = 'rgba(255, 228, 168, 0.6)';

const pools = new Map<string, HTMLCanvasElement>();

/** A pool of light: an ellipse brightest in its middle, falling off in four dithered steps. */
function poolOf({ r, rgb }: Light): HTMLCanvasElement {
  const key = `${r}:${rgb}`;
  let pool = pools.get(key);
  if (!pool) {
    const [w, h] = [r * 2, Math.round(r * 0.7) * 2];
    const [red, green, blue] = rgb.split(',').map(Number) as [number, number, number];
    pool = art.sprite(w, h, (p) => {
      const img = p.ctx.createImageData(w, h);
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const d = Math.hypot((x + 0.5) / r - 1, (y + 0.5) / (h / 2) - 1);
          const step = Math.floor((1 - d) * 4 + BAYER[(y % 4) * 4 + (x % 4)]! / 16);
          if (step > 0) img.data.set([red, green, blue, step * 64 - 1], (y * w + x) * 4);
        }
      }
      p.ctx.putImageData(img, 0, 0);
    });
    pools.set(key, pool);
  }
  return pool;
}

export class Scene {
  readonly pieces = furniture();
  readonly background = background(this.pieces);
  /** Blocked tiles, `row * COLS + col`. */
  readonly solid = new Uint8Array(COLS * ROWS);
  /** Furniture drawn in depth order with the actors, by bottom edge. */
  readonly sorted: Piece[];

  constructor() {
    this.solid.fill(1, 0, COLS * 2);
    for (const piece of this.pieces) {
      if (!piece.solid) continue;
      const [c0, r0, c1, r1] = piece.solid;
      for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) this.solid[r * COLS + c] = 1;
    }
    this.sorted = this.pieces.filter((p) => !p.layer).sort((a, b) => a.y + a.h - (b.y + b.h));
  }

  /** Smallest named piece under a world position. */
  pieceAt(x: number, y: number): Piece | undefined {
    let best: Piece | undefined;
    for (const piece of this.pieces) {
      if (!piece.name || x < piece.x || y < piece.y || x >= piece.x + piece.w || y >= piece.y + piece.h) continue;
      if (!best || piece.w * piece.h < best.w * best.h) best = piece;
    }
    return best;
  }

  drawWall(p: Pix, t: number, date: Date, dark: number, busy: ReadonlySet<Piece>, weather: Weather, still: boolean): void {
    // the sun rises in the right window and sets in the left one
    const dawn = date.getHours() < 12;
    WINDOWS.forEach((x, i) => art.sky(p, x + 2, 6, 28, 16, dark, dawn, i === (dawn ? 1 : 0), t, weather, still));
    art.clockHands(p, CLOCK[0], CLOCK[1], date);
    for (const piece of this.pieces) if (piece.layer === 'wall') piece.animate?.(p, t, busy.has(piece));
  }

  drawFloor(p: Pix, t: number, busy: ReadonlySet<Piece>): void {
    for (const piece of this.pieces) if (piece.layer === 'floor') piece.animate?.(p, t, busy.has(piece));
  }

  drawPiece(p: Pix, piece: Piece, t: number, busy: boolean): void {
    if (piece.sprite) p.ctx.drawImage(piece.sprite, piece.x, piece.y);
    piece.animate?.(p, t, busy);
  }

  /**
   * Daylight shafts, the dawn, dusk or night tint, then pools of light under lamps and screens.
   * Sunshine brightens the shafts, rain dims them and the room, sand turns it amber with dust in the light.
   */
  light(g: CanvasRenderingContext2D, date: Date, dark: number, busy: ReadonlySet<Piece>, t: number, weather: Weather, still: boolean): void {
    const hour = date.getHours() + date.getMinutes() / 60;
    const dawn = hour < 12;
    const { kind, strength } = weather;
    g.globalCompositeOperation = 'lighter';
    if (dark < 1) {
      // the sun shines from the right in the morning, from the left in the evening, longer when low
      const sun = Math.max(-1, Math.min(1, (hour - 13) / 7));
      const len = Math.round(60 + 30 * Math.abs(sun));
      const rgb = mix([255, 244, 214], dawn ? [255, 200, 220] : [255, 180, 120], Math.min(1, dark * 2)).join(', ');
      const shine = (1 - dark) * (1 + strength * SHAFTS[kind]);
      const wt = still ? 0 : t;
      for (const x of WINDOWS) {
        for (let j = 0; j < len; j++) {
          const a = Math.ceil((1 - j / len) * 4) / 4;
          g.fillStyle = `rgba(${rgb}, ${(0.11 * a * shine).toFixed(3)})`;
          g.fillRect(x + 3 + Math.floor(j * 0.9 * sun), 26 + j, 26, 1);
        }
        if (kind !== 'sand') continue;
        // dust motes drifting in the light
        g.fillStyle = MOTE;
        g.globalAlpha = 1 - dark;
        for (let i = 0, n = Math.round(strength * 8); i < n; i++) {
          const j = 4 + ((i * 23 + x) % (len - 8)) + Math.round(Math.sin(wt / 2300 + i * 1.7) * 3);
          g.fillRect(x + 4 + ((i * 11) % 24) + Math.round(Math.sin(wt / 1700 + i * 2.3) * 2) + Math.floor(j * 0.9 * sun), 26 + j, 1, 1);
        }
        g.globalAlpha = 1;
      }
    }
    const veil = WEATHER_TINT[kind];
    if (veil) {
      g.globalCompositeOperation = 'multiply';
      g.fillStyle = veil[Math.round(strength * 16)]!;
      g.fillRect(0, 0, W, H);
    }
    if (dark > 0) {
      g.globalCompositeOperation = 'multiply';
      g.fillStyle = tint(dark, dawn);
      g.fillRect(0, 0, W, H);
      g.globalCompositeOperation = 'lighter';
      const flicker = 0.96 + Math.sin(t / 130) * 0.02 + Math.sin(t / 47) * 0.02;
      for (const piece of this.pieces) {
        for (const l of piece.lights ?? []) {
          const pool = poolOf(l);
          g.globalAlpha = Math.min(1, l.a * dark * (busy.has(piece) ? 1.3 : 1) * (l.rgb === WARM ? flicker : 1));
          g.drawImage(pool, l.x - l.r, l.y - pool.height / 2);
        }
      }
      g.globalAlpha = 1;
    }
    g.globalCompositeOperation = 'source-over';
  }
}
