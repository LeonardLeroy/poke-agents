/** The lab built from a layout in a biome: background, furniture, workstations with their slots, and lighting. */
import type { Biome } from '../core/biome.ts';
import {
  boxOf,
  CLOCK,
  COLS,
  DEFAULT_LAYOUT,
  DOOR,
  FLOOR_TOP,
  H,
  KINDS,
  type KindId,
  type Layout,
  type Light,
  placeLights,
  type Material,
  mirrorOf,
  onTile,
  type Placed,
  type Rect,
  ROWS,
  type Slot,
  slotsOf,
  survey,
  TILE,
  W,
  WARM,
  WHITEBOARD,
  WINDOWS,
} from '../core/layout.ts';
import type { Season } from '../core/season.ts';
import type { Weather } from '../core/weather.ts';
import type { Activity } from '../shared/protocol.ts';
import * as art from './art.ts';
import { BAYER, C, type Pix, rng } from './pix.ts';

export { COLS, DIR, type Dir, H, type Light, ROWS, type Slot, TILE, W } from '../core/layout.ts';

/** The textures of the wooden library side end here, those of the tiled lab side start. */
const WOOD_END = 160;
const FLOOR_Y = FLOOR_TOP * TILE;
const DOOR_AT = [168, 4] as const;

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
  /** Drawn mirrored left to right around `mirror / 2`. */
  mirror?: number;
  slots: Slot[];
  lights?: Light[];
  /** The way down to the basement. */
  hatch?: true;
  animate?(p: Pix, t: number, busy: boolean): void;
}

/** A sprite of a kind of furniture, from the item origin. */
interface Part {
  sprite: HTMLCanvasElement;
  x: number;
  y: number;
  shadow?: 'round';
}

/** How a kind of furniture is drawn; `n` numbers the items of a kind in the layout, for seeded art. */
interface Art {
  /** Sprites drawn with the actors, the first one the piece itself; the others (a desk chair) only hide who sits. */
  parts?(n: number): Part[];
  /** Where a flat piece is named and hovered, when not its whole box. */
  rect?: Rect;
  /** Painted on the floor. */
  decal?(p: Pix, x: number, y: number): void;
  animate?(p: Pix, x: number, y: number, n: number, t: number, busy: boolean): void;
  /** A biome's own piece in place of the kind: its name when hovered and its lights, from the item origin. */
  name?: string;
  lights?: Light[];
}

const sprites = new Map<string, HTMLCanvasElement>();
/** Sprites are drawn once and kept across layouts. */
const once = (key: string, make: () => HTMLCanvasElement) => sprites.get(key) ?? sprites.set(key, make()).get(key)!;
const part = (sprite: HTMLCanvasElement, x = 0, y = 0, shadow?: 'round'): Part => ({ sprite, x, y, shadow });
const SEATS = [[C.b2, C.b1, C.b3], [C.r2, C.r1, C.r3], [C.g3, C.g2, C.g4]] as const;
const PLANTS = [3, 21, 8];

const ART: Record<KindId, Art> = {
  bookshelf: { parts: (n) => [part(once(`bookshelf${n}`, () => art.bookshelf(11 + n * 7)))] },
  'reading-table': { parts: () => [part(once('reading-table', art.readingTable), 0, 0, 'round')] },
  desk: {
    parts(n) {
      const seat = (40 + n) % 3;
      const [base, dark, light] = SEATS[seat]!;
      return [part(once(`desk${n}`, () => art.desk(40 + n))), part(once(`chair${seat}`, () => art.chair(base, dark, light)), 9, 30, 'round')];
    },
    animate: (p, x, y, n, t, busy) => art.deskScreen(p, x, y, 40 + n, t, busy),
  },
  'server-rack': { parts: () => [part(once('rack', art.rack))], animate: (p, x, y, n, t, busy) => art.rackLights(p, x, y, n + 1, t, busy) },
  'map-table': {
    parts: (n) => [part(once(`map-table${n}`, () => art.mapTable(9 + n)))],
    animate(p, x, y, _n, t, busy) {
      if (!busy) return;
      // a ping spreading from the marked spot
      const k = (t / 700) % 1;
      const r = 1 + Math.floor(k * 5);
      for (const [dx, dy] of [[-r, 0], [r, 0], [0, -r], [0, r]] as const) p.px(x + 34 + dx, y + 10 + dy, k < 0.6 ? C.y4 : C.y2);
    },
  },
  radio: { parts: () => [part(once('radio', art.radio))], animate: (p, x, y, _n, t, busy) => art.radioLights(p, x, y, t, busy) },
  workbench: {
    parts: (n) => [part(once(`workbench${n}`, () => art.workbench(4 + n)))],
    animate(p, x, y, _n, t, busy) {
      if (!busy) return;
      // sparks flying off the vise
      const frame = Math.floor(t / 80);
      for (let i = 0; i < 4; i++) {
        const h = (frame * 7 + i * 13) % 17;
        p.px(x + 2 + (h % 9), y + 1 - (h % 5) - (i % 2), i % 2 ? C.y4 : C.y3);
      }
    },
  },
  'help-desk': {
    parts: () => [part(once('counter', art.counter))],
    animate(p, x, y, _n, t, busy) {
      if (!busy || Math.floor(t / 250) % 4 > 1) return;
      // the service bell rings
      for (const [dx, dy] of [[19, 3], [18, 1], [29, 3], [30, 1], [24, -1]] as const) p.px(x + dx, y + dy, C.y4);
    },
  },
  meditation: {
    parts: () => [part(once('bonsai-table', art.bonsaiTable), 0, 0, 'round')],
    decal(p, x, y) {
      // the tatami and the cushions on it
      art.tatami(p, x - 29, y + 6);
      art.cushion(p, x - 23, y + 14, C.p2, C.p1, C.p3);
      art.cushion(p, x + 25, y + 14, C.p2, C.p1, C.p3);
    },
    animate: (p, x, y, _n, t, busy) => art.steam(p, x + 18, y + 3, t, busy ? 10 : 5),
  },
  teleporter: {
    rect: { x: 0, y: 0, w: 31, h: 23 },
    decal: (p, x, y) => art.padBase(p, x + 15, y + 11),
    animate: (p, x, y, _n, t, busy) => art.padGlow(p, x + 15, y + 11, t, busy ? (t / 700) % 1 : 0),
  },
  cushions: {
    decal(p, x, y) {
      art.cushion(p, x, y, C.r3, C.r2, C.r4);
      art.cushion(p, x + 32, y + 18, C.b3, C.b2, C.b4);
      art.cushion(p, x + 64, y, C.y3, C.y2, C.y4);
    },
  },
  lounge: { decal: (p, x, y) => art.rug(p, x, y, 104, 72) },
  // opens while a Pokémon climbs down
  hatch: { decal: art.hatch, animate: (p, x, y, _n, _t, busy) => busy && art.hatchOpen(p, x, y) },
  plant: { parts: (n) => [part(once(`plant${n}`, () => art.plant(PLANTS[n] ?? 30 + n)), 0, 0, 'round')] },
  'floor-lamp': { parts: () => [part(once('floor-lamp', art.floorLamp), 0, 0, 'round')] },
  'coffee-corner': { parts: () => [part(once('coffee-corner', art.coffeeCorner))], animate: (p, x, y, _n, t) => art.steam(p, x + 9, y, t) },
  'water-cooler': { parts: () => [part(once('water-cooler', art.waterCooler))], animate: (p, x, y, _n, t) => art.bubbles(p, x, y, t) },
  bin: { parts: () => [part(once('bin', art.bin), 0, 0, 'round')] },
  cactus: { parts: () => [part(once('cactus', art.cactus), 0, 0, 'round')] },
  'book-stack': { parts: () => [part(once('book-stack', art.bookStack), 0, 0, 'round')] },
  beanbag: { parts: () => [part(once('beanbag', art.beanbag), 0, 0, 'round')] },
  easel: { parts: () => [part(once('easel', art.easel))] },
  guitar: { parts: () => [part(once('guitar', art.guitar), 0, 0, 'round')] },
  fan: { parts: () => [part(once('fan', art.fan), 0, 0, 'round')], animate: (p, x, y, _n, t) => art.fanBlades(p, x + 8, y + 8, t) },
  'christmas-tree': { parts: () => [part(once('christmas-tree', art.christmasTree), 0, 0, 'round')], animate: (p, x, y, _n, t) => art.treeLights(p, x, y, t) },
  fireplace: { parts: () => [part(once('brick-fireplace', art.brickFireplace))], animate: (p, x, y, _n, t) => art.flame(p, x + 12, y + 35, 12, t) },
  'desk-mat': { decal: (p, x, y) => art.deskMat(p, x, y, 144, 124) },
  poster: { parts: (n) => [part(once(`poster${n % 3}`, () => art.poster(n % 3)))] },
  painting: { parts: () => [part(once('painting', art.painting))] },
  'wall-shelf': { parts: () => [part(once('wall-shelf', art.wallShelf))] },
  'neon-sign': { parts: () => [part(once('neon-sign', art.neonSign))] },
  'wall-mirror': { parts: () => [part(once('wall-mirror', art.wallMirror))] },
};

/** How a biome looks: its backdrop, the colors its furniture is made of, and the few pieces it draws its own way. */
interface Look {
  /** The wall or backdrop above the floor, with the door and the window frames. */
  wall(p: Pix): void;
  /** Openings on the sky, by their left edge. */
  windows: readonly number[];
  clock?: true;
  snow?: true;
  /** The room's side and front border. */
  edge: string;
  /** Palette colors of the lab furniture swapped for the biome's materials. */
  tones?: Readonly<Record<string, string>>;
  art?: Partial<Record<KindId, Art>>;
  /** Darkness at its lowest: a cave stays dim and lit by its lanterns. */
  dim?: number;
}

const fir = (snowy: boolean): Art => ({ name: 'Fir', parts: (n) => [part(once(`fir${n}${snowy}`, () => art.fir(PLANTS[n] ?? 30 + n, snowy)), 0, 0, 'round')] });
/** A fire whose flames are drawn every frame, `w` wide with their base at `x, y` from the item. */
const fire = (x: number, y: number, w: number): Art['animate'] => (p, ix, iy, _n, t) => art.flame(p, ix + x, iy + y, w, t);
const glow = (x: number, y: number, r: number, rgb = WARM, a = 0.6): Light[] => [{ x, y, r, rgb, a }];

const LOOKS: Record<Biome, Look> = {
  lab: {
    wall(p) {
      art.doorMat(p, 166, 33);
      art.wall(p, W);
      for (const x of WINDOWS) art.windowFrame(p, x, 4);
      art.clockFace(p, CLOCK[0], CLOCK[1]);
      art.door(p, ...DOOR_AT);
      art.badgeCase(p, 398, 8);
      for (const x of [300, 332, 364]) art.cables(p, x);
    },
    windows: WINDOWS,
    clock: true,
    edge: C.wa0,
  },
  forest: {
    wall(p) {
      art.forestWall(p, W);
      for (const x of WINDOWS) art.leafFrame(p, x, 4);
      art.archway(p, ...DOOR_AT, C.g1);
    },
    windows: WINDOWS,
    edge: C.g0,
    // metal turns to wood, the lab's grey mats to moss
    tones: { [C.m1]: C.w1, [C.m2]: C.w2, [C.m3]: C.w3, [C.m4]: C.w4, [C.m5]: C.w5, [C.m6]: C.w6, [C.t0]: C.g1, '#6c7794': C.g2, [C.t1]: C.g3, [C.t3]: C.g4 },
    art: {
      'floor-lamp': { name: 'Campfire', parts: () => [part(once('campfire', art.campfire), -2, 28)], lights: glow(6, 30, 48), animate: fire(1, 35, 10) },
      plant: fir(false),
      'coffee-corner': { name: 'Tent', parts: () => [part(once('tent', art.tent))], lights: [] },
      cushions: {
        name: 'Sleeping bags',
        decal(p, x, y) {
          art.sleepingBag(p, x, y, C.r2, C.r1);
          art.sleepingBag(p, x + 32, y + 18, C.b2, C.b1);
          art.sleepingBag(p, x + 64, y, C.g3, C.g2);
        },
      },
    },
  },
  beach: {
    wall(p) {
      art.shackWall(p, W);
      for (const x of WINDOWS) art.windowFrame(p, x, 4);
      art.door(p, ...DOOR_AT);
    },
    windows: WINDOWS,
    edge: '#5e5244',
    // driftwood bleached by the sun, straw mats
    tones: {
      [C.w0]: '#3b3128', [C.w1]: '#5e5244', [C.w2]: '#7f705c', [C.w3]: '#a08f76', [C.w4]: '#bfb092', [C.w5]: '#d9cdb0', [C.w6]: '#efe6d0',
      [C.t0]: '#8a6a32', '#6c7794': '#c9a65a', [C.t1]: '#b08d48', [C.t3]: '#e2c681',
    },
    art: {
      'floor-lamp': { name: 'Tiki torch', parts: () => [part(once('torch', art.torch))], lights: glow(6, 4, 44), animate: fire(4, 6, 5) },
      plant: { name: 'Palm tree', parts: () => [part(once('palm', art.palm), -4, -12, 'round')] },
      'coffee-corner': { name: 'Parasol', parts: () => [part(once('parasol', art.parasol))], lights: [] },
      lounge: { name: 'Beach towels', decal: art.towels },
    },
  },
  cave: {
    wall(p) {
      art.caveWall(p, W);
      art.archway(p, ...DOOR_AT, C.m2);
    },
    windows: [],
    edge: C.m0,
    dim: 0.6,
    // stone slabs for desks and shelves, moss for mats
    tones: {
      [C.w0]: C.m0, [C.w1]: C.m1, [C.w2]: C.m2, [C.w3]: C.m3, [C.w4]: C.m4, [C.w5]: C.m5, [C.w6]: C.m6,
      [C.t0]: '#1d2a24', '#6c7794': '#33463a', [C.t1]: '#2a3a30', [C.t3]: '#4d6656',
    },
    art: {
      'floor-lamp': { name: 'Lantern', parts: () => [part(once('lantern', art.lantern), 0, 0, 'round')], lights: glow(9, 10, 46) },
      plant: { name: 'Crystals', parts: (n) => [part(once(`crystals${n}`, () => art.crystals(PLANTS[n] ?? 30 + n)), 0, 0, 'round')], lights: glow(10, 18, 24, '190, 140, 255', 0.5) },
    },
  },
  snow: {
    wall(p) {
      art.doorMat(p, 166, 33);
      art.logWall(p, W);
      for (const x of WINDOWS) art.snowyFrame(p, x + 2, 6);
      art.clockFace(p, CLOCK[0], CLOCK[1]);
      art.door(p, ...DOOR_AT);
    },
    windows: WINDOWS,
    clock: true,
    snow: true,
    edge: C.w0,
    // a wool rug for the grey mats
    tones: { [C.t0]: C.r0, '#6c7794': C.r1, [C.t1]: C.r2, [C.t3]: C.pa2 },
    art: {
      'coffee-corner': { name: 'Fireplace', parts: () => [part(once('fireplace', art.fireplace))], lights: glow(16, 28, 56), animate: fire(9, 32, 14) },
      plant: fir(true),
    },
  },
};

/** Room around a decal drawn into its own sprite: a rug's fringe hangs past its box. */
const PAD = 4;
const toned = new Map<string, HTMLCanvasElement>();

/** How a kind is drawn in a biome: its own piece there, or the lab's in the biome's colors. */
function artOf(biome: Biome, kind: KindId): Art {
  const { tones, art: own } = LOOKS[biome];
  const base = ART[kind];
  if (own?.[kind]) return { ...own[kind] };
  if (!tones) return base;
  const tone = (key: string, src: () => HTMLCanvasElement) => toned.get(key) ?? toned.set(key, art.recolor(src(), tones)).get(key)!;
  const { box } = KINDS[kind];
  return {
    ...base,
    parts: base.parts && ((n) => base.parts!(n).map((pt, i) => ({ ...pt, sprite: tone(`${biome}:${kind}:${n}:${i}`, () => pt.sprite) }))),
    decal:
      base.decal &&
      ((p, x, y) => {
        const flat = tone(`${biome}:${kind}`, () => art.sprite(box.w + 2 * PAD, box.h + 2 * PAD, (q) => base.decal!(q, PAD - box.x, PAD - box.y)));
        p.ctx.drawImage(flat, x + box.x - PAD, y + box.y - PAD);
      }),
  };
}

/** Plant leaves through the year: blossom tips in spring, the summer greens, autumn reds, frosted tips in winter. */
const LEAVES: Record<Season, Readonly<Record<string, string>> | undefined> = {
  spring: { [C.g4]: C.pk, [C.g5]: C.pk2 },
  summer: undefined,
  autumn: { [C.g1]: '#5a2a10', [C.g2]: '#8a3d14', [C.g3]: '#c0621c', [C.g4]: C.y2, [C.g5]: C.y3 },
  winter: { [C.g2]: '#3d5a4a', [C.g3]: '#5c7d6a', [C.g4]: C.t3, [C.g5]: C.white },
};
/** What lies on the rugs: blossom petals in spring, fallen leaves in autumn. */
const LITTER: Partial<Record<Season, readonly string[]>> = {
  spring: [C.pk, C.pk2, C.white],
  autumn: [C.y2, '#c0621c', C.r2, '#8a3d14'],
};
const seasoned = new Map<string, HTMLCanvasElement>();

/** A kind's parts in a season: only plants change. */
function inSeason(kind: KindId, parts: Part[] | undefined, season: Season, key: string): Part[] | undefined {
  const tones = LEAVES[season];
  if (kind !== 'plant' || !tones || !parts) return parts;
  return parts.map((pt, i) => {
    const k = `${season}:${key}:${i}`;
    return { ...pt, sprite: seasoned.get(k) ?? seasoned.set(k, art.recolor(pt.sprite, tones)).get(k)! };
  });
}

/** The name of a kind as a biome draws it. */
export const nameOf = (biome: Biome, kind: KindId): string => LOOKS[biome].art?.[kind]?.name ?? KINDS[kind].name;

/** Runs `draw` mirrored left to right around `mirror / 2`, when set. */
function mirrored(ctx: CanvasRenderingContext2D, mirror: number | undefined, draw: () => void): void {
  if (mirror === undefined) return draw();
  ctx.save();
  ctx.translate(mirror, 0);
  ctx.scale(-1, 1);
  draw();
  ctx.restore();
}

/** Each item's number among the items of its kind. */
function numbers(items: readonly Placed[]): number[] {
  const seen = new Map<KindId, number>();
  return items.map((item) => {
    const n = seen.get(item.kind) ?? 0;
    seen.set(item.kind, n + 1);
    return n;
  });
}

/** The whiteboard and the door, on the wall whatever the layout. */
function wallPieces(): Piece[] {
  return [
    {
      name: 'Whiteboard',
      activity: 'planning',
      layer: 'wall',
      x: 200,
      y: 4,
      w: 48,
      h: 28,
      slots: [...WHITEBOARD],
      animate(p, t, busy) {
        if (!busy) return;
        // a marker stroke growing across the board, then a fresh line
        const k = Math.floor(t / 90) % 32;
        const row = Math.floor(t / 2880) % 2;
        p.h(205, 23 + row * 2, Math.min(k, 21), C.b2);
        if (k < 21) p.px(205 + k, 22 + row * 2, C.r3);
      },
    },
    { name: 'Door', layer: 'wall', x: 168, y: 4, w: 24, h: 28, slots: [DOOR] },
  ];
}

function furniture(layout: Layout, biome: Biome, season: Season): Piece[] {
  const list = wallPieces();
  const ns = numbers(layout.items);
  layout.items.forEach((item, i) => {
    const kind = KINDS[item.kind];
    const { parts, rect, animate, lights } = artOf(biome, item.kind);
    const n = ns[i]!;
    const mirror = mirrorOf(item);
    const place = ({ x, y, w, h }: Rect) => ({ x: mirror === undefined ? item.x + x : mirror - item.x - x - w, y: item.y + y, w, h });
    const sized = ({ sprite, x, y }: Part): Rect => ({ x, y, w: sprite.width, h: sprite.height });
    const [main, ...rest] = inSeason(item.kind, parts?.(n), season, `${biome}:${n}`) ?? [];
    list.push({
      ...(kind.wall ? { layer: 'wall' as const, ...place(kind.box) } : main ? { sprite: main.sprite, shadow: main.shadow, ...place(sized(main)) } : { layer: 'floor' as const, ...place(rect ?? kind.box) }),
      name: kind.deco ? undefined : nameOf(biome, item.kind),
      activity: kind.activity,
      mirror,
      slots: slotsOf(item),
      lights: placeLights(item, lights ?? kind.lights),
      ...(item.kind === 'hatch' ? { hatch: true as const } : {}),
      animate: animate && ((p, t, busy) => animate(p, item.x, item.y, n, t, busy)),
    });
    for (const extra of rest) list.push({ sprite: extra.sprite, shadow: extra.shadow, mirror, slots: [], ...place(sized(extra)) });
  });
  return list;
}

/** Floor textures over the whole room, so the tiles of a material join seamlessly wherever they are. */
const FLOORS: Record<Material, (p: Pix) => void> = {
  w(p) {
    art.woodFloor(p, 0, FLOOR_Y, WOOD_END, H - FLOOR_Y, 11);
    art.woodFloor(p, WOOD_END, FLOOR_Y, W - WOOD_END, H - FLOOR_Y, 13);
  },
  l(p) {
    art.labFloor(p, 0, FLOOR_Y, WOOD_END, H - FLOOR_Y, 5);
    art.labFloor(p, WOOD_END, FLOOR_Y, W - WOOD_END, H - FLOOR_Y, 7);
  },
  m: (p) => art.matFloor(p, 0, FLOOR_Y, W, H - FLOOR_Y),
  c: (p) => art.carpetFloor(p, 0, FLOOR_Y, W, H - FLOOR_Y),
  t: (p) => art.tatamiFloor(p, 0, FLOOR_Y, W, H - FLOOR_Y, 63),
  g: (p) => art.grassFloor(p, 0, FLOOR_Y, W, H - FLOOR_Y, 17),
  s: (p) => art.sandFloor(p, 0, FLOOR_Y, W, H - FLOOR_Y, 19),
  r: (p) => art.rockFloor(p, 0, FLOOR_Y, W, H - FLOOR_Y, 23),
};
/** Mats, carpets and tatami cover whole tiles, with a rim along their edge. */
const RIMS: Partial<Record<Material, readonly string[]>> = { m: art.MAT_RIM, c: art.CARPET_RIM, t: art.TATAMI_RIM };
const textures = new Map<Material, HTMLCanvasElement>();
const texture = (m: Material) => textures.get(m) ?? textures.set(m, art.sprite(W, H, FLOORS[m])).get(m)!;

/** Each tile from the texture of its material, a metal strip where wood meets lab tiles, rims around coverings. */
function paintFloor(p: Pix, floor: readonly string[]): void {
  const at = (c: number, r: number) => (c < 0 || c >= COLS || r < FLOOR_TOP || r >= ROWS ? undefined : (floor[r - FLOOR_TOP]![c] as Material));
  const tiles: [number, number, Material][] = [];
  for (let r = FLOOR_TOP; r < ROWS; r++) for (let c = 0; c < COLS; c++) tiles.push([c, r, at(c, r)!]);
  for (const [c, r, m] of tiles) p.ctx.drawImage(texture(m), c * TILE, r * TILE, TILE, TILE, c * TILE, r * TILE, TILE, TILE);
  const hard = (a: Material, b?: Material) => (a === 'w' && b === 'l') || (a === 'l' && b === 'w');
  for (const [c, r, m] of tiles) {
    const [x, y] = [c * TILE, r * TILE];
    if (hard(m, at(c - 1, r))) {
      p.rect(x - 1, y, 2, TILE, C.m3);
      p.v(x - 1, y, TILE, C.m4);
    }
    if (hard(m, at(c, r - 1))) {
      p.rect(x, y - 1, TILE, 2, C.m3);
      p.h(x, y - 1, TILE, C.m4);
    }
  }
  for (const [c, r, m] of tiles) {
    const colors = RIMS[m];
    if (colors) art.rim(p, c * TILE, r * TILE, TILE, colors, (dx, dy) => (at(c + dx, r + dy) ?? m) !== m);
  }
}

function background(layout: Layout, pieces: readonly Piece[], biome: Biome, season: Season): HTMLCanvasElement {
  const look = LOOKS[biome];
  return art.sprite(W, H, (p) => {
    paintFloor(p, layout.floor);
    // rugs and mats, the biggest first so smaller ones lie on top
    const area = (item: Placed) => boxOf(item).w * boxOf(item).h;
    const flat = layout.items.filter((item) => ART[item.kind].decal || look.art?.[item.kind]?.decal).sort((a, b) => area(b) - area(a));
    for (const item of flat) mirrored(p.ctx, mirrorOf(item), () => artOf(biome, item.kind).decal?.(p, item.x, item.y));
    const litter = LITTER[season];
    if (litter) {
      for (const item of flat.filter((f) => f.kind === 'lounge')) {
        const box = boxOf(item);
        const r = rng(item.x * 31 + item.y);
        for (let i = 0; i < 14; i++) {
          const x = item.x + box.x + 2 + Math.floor(r() * (box.w - 5));
          const y = item.y + box.y + 2 + Math.floor(r() * (box.h - 4));
          const c = litter[i % litter.length]!;
          p.px(x, y, c);
          p.px(x + 1, y, c);
          if (i % 3 === 0) p.px(x, y + 1, c);
        }
      }
    }
    look.wall(p);
    art.whiteboard(p, 200, 4, 5);
    const ns = numbers(layout.items);
    layout.items.forEach((item, i) => KINDS[item.kind].wall && drawItem(p, item, ns[i], biome));
    // the wall casts a soft shadow on the floor
    p.rect(0, 32, W, 2, 'rgba(10, 8, 24, 0.3)');
    p.h(0, 34, W, 'rgba(10, 8, 24, 0.14)');
    for (const piece of pieces) {
      if (!piece.sprite) continue;
      const bottom = piece.y + piece.h;
      if (piece.shadow === 'round') p.ellipse(piece.x + (piece.w >> 1), bottom - 1, (piece.w >> 1) - 2, 2, 'rgba(10, 8, 24, 0.28)');
      else art.contactShadow(p.ctx, piece.x, bottom - 1, piece.w);
    }
    art.roomEdges(p, W, H, look.edge);
  });
}

/** An item alone at its place, floor art then sprites, for the editor's palette and previews. */
export function drawItem(p: Pix, item: Placed, n = 0, biome: Biome = 'lab'): void {
  const { parts, decal } = artOf(biome, item.kind);
  mirrored(p.ctx, mirrorOf(item), () => {
    decal?.(p, item.x, item.y);
    for (const { sprite, x, y } of parts?.(n) ?? []) p.ctx.drawImage(sprite, item.x + x, item.y + y);
  });
}

/** One tile of a floor material, rimmed all around when it is a covering. */
export function drawMaterial(p: Pix, m: Material, x: number, y: number): void {
  p.ctx.drawImage(texture(m), 4 * TILE, 4 * TILE, TILE, TILE, x, y, TILE, TILE);
  const colors = RIMS[m];
  if (colors) art.rim(p, x, y, TILE, colors, () => true);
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
export function poolOf({ r, rgb }: Light): HTMLCanvasElement {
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
  readonly layout: Layout;
  readonly biome: Biome;
  readonly season: Season;
  /** Darkness at its lowest in this biome. */
  readonly dim: number;
  private readonly look: Look;
  readonly pieces: Piece[];
  readonly background: HTMLCanvasElement;
  /** Blocked tiles, `row * COLS + col`. */
  readonly solid: Uint8Array;
  /** Tiles in reach of the door. */
  private readonly reach: Uint8Array;
  /** Furniture drawn in depth order with the actors, by bottom edge. */
  readonly sorted: Piece[];

  constructor(layout: Layout = DEFAULT_LAYOUT, biome: Biome = 'lab', season: Season = 'summer') {
    this.layout = layout;
    this.biome = biome;
    this.season = season;
    this.look = LOOKS[biome];
    this.dim = this.look.dim ?? 0;
    const { solid, reach } = survey(layout);
    this.solid = solid;
    this.reach = reach;
    this.pieces = furniture(layout, biome, season);
    this.background = background(layout, this.pieces, biome, season);
    this.sorted = this.pieces.filter((p) => !p.layer).sort((a, b) => a.y + a.h - (b.y + b.h));
  }

  /** Whether a Pokémon walks there from the door. */
  inReach(x: number, y: number): boolean {
    return onTile(this.reach, x, y);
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
    this.look.windows.forEach((x, i) => {
      art.sky(p, x + 2, 6, 28, 16, dark, dawn, i === (dawn ? 1 : 0), t, weather, still);
      if (this.look.snow) art.snowfall(p, x + 2, 6, 28, 16, t);
      else art.seasonGlass(p, x + 2, 6, 28, 16, this.season, t);
    });
    if (this.look.clock) art.clockHands(p, CLOCK[0], CLOCK[1], date);
    for (const piece of this.pieces) if (piece.layer === 'wall') piece.animate?.(p, t, busy.has(piece));
  }

  drawFloor(p: Pix, t: number, busy: ReadonlySet<Piece>): void {
    for (const piece of this.pieces) {
      const { animate } = piece;
      if (piece.layer === 'floor' && animate) mirrored(p.ctx, piece.mirror, () => animate(p, t, busy.has(piece)));
    }
  }

  drawPiece(p: Pix, piece: Piece, t: number, busy: boolean): void {
    mirrored(p.ctx, piece.mirror, () => {
      // drawn where the unflipped piece stands, the mirror takes it to its place
      if (piece.sprite) p.ctx.drawImage(piece.sprite, piece.mirror === undefined ? piece.x : piece.mirror - piece.x - piece.w, piece.y);
      piece.animate?.(p, t, busy);
    });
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
      for (const x of this.look.windows) {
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
      const flicker = still ? 1 : 0.96 + Math.sin(t / 130) * 0.02 + Math.sin(t / 47) * 0.02;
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
