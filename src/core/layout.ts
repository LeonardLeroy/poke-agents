/**
 * Lab layouts as plain JSON: the furniture placed in the room and the floor of each tile. Also the geometry of
 * every kind of furniture and the rules that keep a layout usable: everything in the room, no two pieces on
 * the same floor, and a workstation within reach of the door for every activity.
 */
import type { Activity } from '../shared/protocol.ts';
import { type Grid, reachable } from './path.ts';

export const TILE = 16;
export const COLS = 30;
export const ROWS = 17;
export const W = COLS * TILE;
export const H = ROWS * TILE;
/** The wall takes the top rows; the floor starts below them. */
export const FLOOR_TOP = 2;
const FLOOR_Y = FLOOR_TOP * TILE;
/** Items kept from a layout, at most. */
export const MAX_ITEMS = 200;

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

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export const WARM = '255, 206, 140';
export const SCREEN = '90, 255, 210';

export interface Kind {
  name: string;
  /** Decorations show no name when hovered. */
  deco?: true;
  activity?: Activity;
  /** Lies flat: walked over and drawn with the floor. */
  flat?: true;
  /** Hangs on the wall: kept on it, clear of its windows, door and clock, drawn with it. */
  wall?: true;
  /** What it covers from its origin: picked by the editor, kept in the room, flipped around its middle. */
  box: Rect;
  /** Blocked pixels from its origin; every tile they touch is solid. At least a tile away from its slots. */
  solid?: Rect;
  /** Where Pokémon stand to use it. */
  slots: Slot[];
  lights?: Light[];
}

const up = (x: number, y: number): Slot => ({ x, y, face: DIR.up });
const rect = (x: number, y: number, w: number, h: number): Rect => ({ x, y, w, h });

/** Every kind of furniture, in palette order, workstations first. */
const kinds = {
  bookshelf: { name: 'Library', activity: 'reading', box: rect(0, 0, 32, 44), solid: rect(0, 28, 32, 11), slots: [up(16, 54)] },
  'reading-table': {
    name: 'Reading table',
    activity: 'reading',
    box: rect(0, 0, 32, 24),
    solid: rect(0, 8, 32, 11),
    slots: [{ x: -16, y: 16, face: DIR.right }, { x: 48, y: 16, face: DIR.left }, up(16, 34)],
    lights: [{ x: 25, y: 8, r: 34, rgb: WARM, a: 0.5 }],
  },
  desk: { name: 'Desk', activity: 'writing', box: rect(0, 0, 32, 43), solid: rect(0, 10, 32, 13), slots: [up(16, 38)], lights: [{ x: 16, y: 9, r: 20, rgb: SCREEN, a: 0.3 }] },
  'server-rack': {
    name: 'Server rack',
    activity: 'running',
    box: rect(0, 0, 24, 44),
    solid: rect(0, 28, 24, 11),
    slots: [up(12, 54)],
    lights: [{ x: 12, y: 22, r: 22, rgb: '80, 255, 170', a: 0.22 }],
  },
  'map-table': {
    name: 'Map table',
    activity: 'searching',
    box: rect(0, 0, 48, 30),
    solid: rect(6, 6, 36, 19),
    slots: [{ x: -10, y: 18, face: DIR.right }, { x: 58, y: 18, face: DIR.left }, up(24, 40), { x: 24, y: -10, face: DIR.down }],
  },
  radio: { name: 'Radio station', activity: 'browsing', box: rect(0, 0, 32, 40), solid: rect(0, 24, 32, 11), slots: [up(8, 50), up(26, 50)], lights: [{ x: 21, y: 16, r: 14, rgb: SCREEN, a: 0.3 }] },
  workbench: { name: 'Workbench', activity: 'tooling', box: rect(0, 0, 48, 28), solid: rect(0, 12, 48, 11), slots: [up(12, 38), up(36, 38)] },
  'help-desk': { name: 'Help desk', activity: 'waiting', box: rect(0, 0, 48, 24), solid: rect(0, 16, 48, 5), slots: [up(12, 36), up(24, 36), up(36, 36)] },
  meditation: {
    name: 'Meditation corner',
    activity: 'thinking',
    // the tatami mats and their cushions spread around the tea table
    box: rect(-29, 0, 79, 39),
    solid: rect(2, 14, 16, 6),
    slots: [{ x: -14, y: 22, face: DIR.down }, { x: 34, y: 22, face: DIR.down }],
    lights: [{ x: 18, y: 4, r: 14, rgb: WARM, a: 0.45 }],
  },
  teleporter: {
    name: 'Teleporter',
    activity: 'delegating',
    flat: true,
    box: rect(-4, -4, 39, 31),
    slots: [{ x: -9, y: 13, face: DIR.right }, { x: 39, y: 13, face: DIR.left }],
    lights: [{ x: 15, y: 11, r: 30, rgb: '90, 230, 255', a: 0.4 }],
  },
  cushions: { name: 'Cushions', activity: 'sleeping', flat: true, box: rect(0, 0, 82, 30), slots: [{ x: 9, y: 8, face: DIR.down }, { x: 41, y: 26, face: DIR.down }, { x: 73, y: 8, face: DIR.down }] },
  lounge: {
    name: 'Lounge',
    activity: 'idle',
    flat: true,
    box: rect(0, 0, 104, 72),
    slots: [{ x: 22, y: 16, face: DIR.downRight }, { x: 64, y: 18, face: DIR.down }, { x: 92, y: 60, face: DIR.left }, { x: 24, y: 64, face: DIR.right }],
  },
  // the way down to the basement, where background tasks run; walked over, with room to stand on its lid
  hatch: { name: 'Basement hatch', flat: true, box: rect(0, 0, 24, 20), slots: [{ x: 12, y: 10, face: DIR.down }] },
  plant: { name: 'Plant', deco: true, box: rect(0, 0, 20, 32), solid: rect(0, 20, 20, 12), slots: [] },
  'floor-lamp': { name: 'Floor lamp', deco: true, box: rect(0, 0, 12, 38), solid: rect(0, 26, 12, 12), slots: [], lights: [{ x: 6, y: 14, r: 48, rgb: WARM, a: 0.55 }] },
  'coffee-corner': { name: 'Coffee corner', box: rect(0, 0, 32, 36), solid: rect(0, 20, 32, 16), slots: [], lights: [{ x: 17, y: 6, r: 10, rgb: '255, 110, 90', a: 0.35 }] },
  'water-cooler': { name: 'Water cooler', box: rect(0, 0, 14, 32), solid: rect(0, 16, 14, 16), slots: [] },
  bin: { name: 'Bin', deco: true, box: rect(0, 0, 10, 12), slots: [] },
  cactus: { name: 'Cactus', deco: true, box: rect(0, 0, 12, 22), solid: rect(0, 16, 12, 6), slots: [] },
  'book-stack': { name: 'Book stack', deco: true, box: rect(0, 0, 14, 14), slots: [] },
  beanbag: { name: 'Beanbag', deco: true, box: rect(0, 0, 24, 18), solid: rect(0, 8, 24, 10), slots: [] },
  easel: { name: 'Easel', deco: true, box: rect(0, 0, 20, 34), solid: rect(0, 26, 20, 8), slots: [] },
  guitar: { name: 'Guitar', deco: true, box: rect(0, 0, 14, 34), solid: rect(0, 26, 14, 8), slots: [] },
  fan: { name: 'Fan', deco: true, box: rect(0, 0, 16, 36), solid: rect(2, 30, 12, 6), slots: [] },
  'christmas-tree': { name: 'Christmas tree', deco: true, box: rect(0, 0, 26, 44), solid: rect(4, 34, 18, 10), slots: [], lights: [{ x: 13, y: 22, r: 30, rgb: WARM, a: 0.35 }] },
  fireplace: { name: 'Fireplace', deco: true, box: rect(0, 0, 36, 40), solid: rect(0, 26, 36, 14), slots: [], lights: [{ x: 18, y: 31, r: 52, rgb: WARM, a: 0.55 }] },
  'desk-mat': { name: 'Desk mat', deco: true, flat: true, box: rect(0, 0, 144, 124), slots: [] },
  poster: { name: 'Poster', deco: true, wall: true, box: rect(0, 0, 14, 18), slots: [] },
  painting: { name: 'Painting', deco: true, wall: true, box: rect(0, 0, 20, 15), slots: [] },
  'wall-shelf': { name: 'Wall shelf', deco: true, wall: true, box: rect(0, 0, 26, 13), slots: [] },
  'neon-sign': { name: 'Neon sign', deco: true, wall: true, box: rect(0, 0, 16, 20), slots: [], lights: [{ x: 8, y: 10, r: 26, rgb: '255, 130, 210', a: 0.35 }] },
  'wall-mirror': { name: 'Wall mirror', deco: true, wall: true, box: rect(0, 0, 21, 25), slots: [] },
} satisfies Record<string, Kind>;

export type KindId = keyof typeof kinds;
export const KINDS: Record<KindId, Kind> = kinds;

/** Floor materials by their letter in `Layout.floor`. */
export const MATERIALS = { w: 'Wood', l: 'Lab tiles', m: 'Mat', c: 'Carpet', t: 'Tatami', g: 'Grass', s: 'Sand', r: 'Rock' } as const;
export type Material = keyof typeof MATERIALS;

export interface Placed {
  kind: KindId;
  /** Origin in room pixels. */
  x: number;
  y: number;
  /** Mirrored left to right, the turn of a room seen from the front. */
  flip?: boolean;
}

export interface Layout {
  version: 1;
  items: Placed[];
  /** One string per tile row below the wall, one material letter per tile. */
  floor: string[];
}

/** The whiteboard hangs on the wall and the door stays the way in: neither is part of a layout. */
export const WHITEBOARD: readonly Slot[] = [up(214, 46), up(234, 46)];
export const DOOR: Slot = { x: 180, y: 40, face: DIR.down };
const DOOR_TILE = rect(Math.floor(DOOR.x / TILE) * TILE, Math.floor(DOOR.y / TILE) * TILE, TILE, TILE);
/** Where the windows and the clock hang, from the left of the wall. */
export const WINDOWS = [112, 260] as const;
export const CLOCK = [158, 11] as const;
/** Wall pieces start below the trim along the ceiling. */
const WALL_TOP = 4;
/** What already hangs on the wall: the windows, the clock, the door, the whiteboard and the badge case. */
export const FIXTURES: readonly Rect[] = [
  ...WINDOWS.map((x) => rect(x - 6, 2, 44, 24)),
  rect(CLOCK[0] - 7, CLOCK[1] - 7, 15, 15),
  rect(168, 4, 24, 28),
  rect(200, 4, 48, 24),
  rect(398, 8, 26, 14),
];

/** Activities that need a workstation; finished agents leave. */
export const WORK: readonly Activity[] = ['reading', 'writing', 'running', 'searching', 'browsing', 'planning', 'delegating', 'waiting', 'tooling', 'thinking', 'sleeping', 'idle'];

const at = (kind: KindId, x: number, y: number): Placed => ({ kind, x, y });

/** The lab as it ships: wood under the library, tiles under the lab. */
export const DEFAULT_LAYOUT: Layout = {
  version: 1,
  items: [
    at('desk-mat', 168, 62),
    at('bookshelf', 8, 4),
    at('bookshelf', 40, 4),
    at('bookshelf', 72, 4),
    at('reading-table', 40, 88),
    at('plant', 140, 16),
    at('server-rack', 300, 4),
    at('server-rack', 332, 4),
    at('server-rack', 364, 4),
    at('coffee-corner', 428, 12),
    at('water-cooler', 461, 16),
    at('desk', 176, 70),
    at('desk', 224, 70),
    at('desk', 272, 70),
    at('bin', 308, 84),
    at('desk', 176, 134),
    at('desk', 224, 134),
    at('desk', 272, 134),
    at('bin', 308, 148),
    at('map-table', 336, 114),
    at('radio', 420, 88),
    at('workbench', 392, 180),
    at('help-desk', 216, 208),
    at('meditation', 310, 226),
    at('teleporter', 305, 189),
    at('cushions', 20, 196),
    at('lounge', 12, 168),
    at('hatch', 120, 140),
    at('floor-lamp', 4, 122),
    at('plant', 452, 236),
    at('plant', 162, 236),
  ],
  floor: Array.from({ length: ROWS - FLOOR_TOP }, () => 'w'.repeat(10) + 'l'.repeat(COLS - 10)),
};

/** Twice the x of the axis a flipped item is mirrored around, the middle of its box. */
export function mirrorOf(item: Placed): number | undefined {
  const box = KINDS[item.kind].box;
  return item.flip ? 2 * (item.x + box.x) + box.w : undefined;
}

const flipX = (item: Placed, x: number, w = 0) => {
  const m = mirrorOf(item);
  return m === undefined ? item.x + x : m - item.x - x - w;
};

export function boxOf(item: Placed): Rect {
  const { box } = KINDS[item.kind];
  return rect(item.x + box.x, item.y + box.y, box.w, box.h);
}

/** Blocked pixels in the room, if any. */
export function footprint(item: Placed): Rect | undefined {
  const s = KINDS[item.kind].solid;
  return s && rect(flipX(item, s.x, s.w), item.y + s.y, s.w, s.h);
}

/** Slots in the room: flipped ones face the other way. */
export function slotsOf(item: Placed): Slot[] {
  return KINDS[item.kind].slots.map((s) => ({ x: flipX(item, s.x), y: item.y + s.y, face: item.flip ? (((8 - s.face) % 8) as Dir) : s.face }));
}

export function lightsOf(item: Placed): Light[] {
  return placeLights(item, KINDS[item.kind].lights);
}

/** Lights given from an item's origin, in the room: a biome may draw the item as something else with its own lights. */
export function placeLights(item: Placed, lights: readonly Light[] = []): Light[] {
  return lights.map((l) => ({ ...l, x: flipX(item, l.x), y: item.y + l.y }));
}

const overlap = (a: Rect, b: Rect) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
const within = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/**
 * Moves an item the least so it stays in the room: box and slots inside, its foot on the floor, flat pieces and
 * blocked tiles below the wall.
 */
export function clampItem(item: Placed): Placed {
  const kind = KINDS[item.kind];
  const box = boxOf(item);
  if (kind.wall) return { ...item, x: item.x + within(0, -box.x, W - box.x - box.w), y: item.y + within(0, WALL_TOP - box.y, FLOOR_Y - box.y - box.h) };
  let [x0, y0, x1, y1] = [box.x, box.y, box.x + box.w, box.y + box.h];
  // a Pokémon standing at a slot keeps half a tile of room around it
  for (const s of slotsOf(item)) [x0, y0, x1, y1] = [Math.min(x0, s.x - 8), Math.min(y0, s.y - 8), Math.max(x1, s.x + 8), Math.max(y1, s.y + 8)];
  const solid = footprint(item);
  const top = Math.max(-y0, FLOOR_Y + 8 - (box.y + box.h), kind.flat ? FLOOR_Y - box.y : -Infinity, solid ? FLOOR_Y - solid.y : -Infinity);
  return { ...item, x: item.x + within(0, -x0, W - x1), y: item.y + within(0, top, H - y1) };
}

/** Whether `items[i]` stands clear of the door and of every other piece's blocked pixels; a wall piece, of the fixtures and other wall pieces. */
export function fits(items: readonly Placed[], i: number): boolean {
  if (KINDS[items[i]!.kind].wall) {
    const box = boxOf(items[i]!);
    return !FIXTURES.some((f) => overlap(box, f)) && items.every((other, j) => j === i || !KINDS[other.kind].wall || !overlap(box, boxOf(other)));
  }
  const solid = footprint(items[i]!);
  if (!solid) return true;
  if (overlap(solid, DOOR_TILE)) return false;
  return items.every((other, j) => {
    const s = j === i ? undefined : footprint(other);
    return !s || !overlap(solid, s);
  });
}

/**
 * A layout from storage or from a file, which may come from anywhere. Unknown kinds and pieces in the way of
 * others are dropped, the rest kept in the room, unknown floors replaced. Undefined when the shape is wrong.
 */
export function cleanLayout(value: unknown): Layout | undefined {
  if (!value || typeof value !== 'object') return undefined;
  const { version, items, floor } = value as Record<string, unknown>;
  if (version !== 1 || !Array.isArray(items) || !Array.isArray(floor) || floor.length !== ROWS - FLOOR_TOP) return undefined;
  if (!floor.every((row) => typeof row === 'string' && row.length === COLS)) return undefined;
  const out: Placed[] = [];
  for (const raw of items) {
    if (out.length >= MAX_ITEMS) break;
    if (!raw || typeof raw !== 'object') continue;
    const { kind, x, y, flip } = raw as Record<string, unknown>;
    if (typeof kind !== 'string' || !Object.hasOwn(KINDS, kind) || typeof x !== 'number' || typeof y !== 'number' || !Number.isFinite(x) || !Number.isFinite(y)) continue;
    // far outside the room is still the room's edge
    const item: Placed = { kind: kind as KindId, x: Math.round(within(x, -W, 2 * W)), y: Math.round(within(y, -H, 2 * H)) };
    if (flip === true) item.flip = true;
    out.push(clampItem(item));
    if (!fits(out, out.length - 1)) out.pop();
  }
  const rows = floor as string[];
  const tile = (m: string, r: number, c: number) => (Object.hasOwn(MATERIALS, m) ? m : DEFAULT_LAYOUT.floor[r]![c]!);
  return { version: 1, items: out, floor: rows.map((row, r) => row.split('').map((m, c) => tile(m, r, c)).join('')) };
}

export interface Station extends Slot {
  activity: Activity;
}

export interface Survey {
  /** Blocked tiles, `row * COLS + col`: the wall and the furniture. */
  solid: Uint8Array;
  /** Tiles Pokémon can walk to from the door, `row * COLS + col`. */
  reach: Uint8Array;
  /** Workstation slots, the whiteboard's included. */
  stations: Station[];
  /** Activities left without a workstation in reach of the door. */
  missing: Activity[];
}

/** Whether a point of the room lies on a tile set in `mask`. */
export function onTile(mask: Uint8Array, x: number, y: number): boolean {
  const c = Math.floor(x / TILE);
  const r = Math.floor(y / TILE);
  return c >= 0 && r >= 0 && c < COLS && r < ROWS && mask[r * COLS + c] === 1;
}

/** Blocked tiles, the tiles in reach of the door, and which activities lost their last workstation in reach. */
export function survey(layout: Layout): Survey {
  const solid = new Uint8Array(COLS * ROWS).fill(1, 0, COLS * FLOOR_TOP);
  for (const item of layout.items) {
    const s = footprint(item);
    if (!s) continue;
    for (let r = Math.floor(s.y / TILE); r <= Math.floor((s.y + s.h - 1) / TILE); r++) {
      for (let c = Math.floor(s.x / TILE); c <= Math.floor((s.x + s.w - 1) / TILE); c++) solid[r * COLS + c] = 1;
    }
  }
  const grid: Grid = { cols: COLS, rows: ROWS, solid };
  const reach = reachable(grid, [Math.floor(DOOR.x / TILE), Math.floor(DOOR.y / TILE)]);
  const stations: Station[] = WHITEBOARD.map((s) => ({ ...s, activity: 'planning' }));
  for (const item of layout.items) {
    const { activity } = KINDS[item.kind];
    if (activity) for (const s of slotsOf(item)) stations.push({ ...s, activity });
  }
  const served = new Set(stations.filter((s) => onTile(reach, s.x, s.y)).map((s) => s.activity));
  return { solid, reach, stations, missing: WORK.filter((a) => !served.has(a)) };
}
