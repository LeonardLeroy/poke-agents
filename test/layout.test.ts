import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  clampItem,
  cleanLayout,
  COLS,
  DEFAULT_LAYOUT,
  DIR,
  DOOR,
  fits,
  footprint,
  KINDS,
  type KindId,
  type Layout,
  lightsOf,
  MAX_ITEMS,
  onTile,
  type Placed,
  ROWS,
  slotsOf,
  survey,
  WORK,
} from '../src/core/layout.ts';

const { down, downRight, right, up, left } = DIR;
const layout = (items: Placed[]): Layout => ({ version: 1, items, floor: DEFAULT_LAYOUT.floor });

// The lab before layouts, as src/webview/scene.ts built it by hand.
const SOLID = [
  [0, 2, 2, 2], [2, 2, 4, 2], [4, 2, 6, 2], [2, 6, 4, 6], [8, 2, 9, 2], [18, 2, 20, 2], [20, 2, 22, 2], [22, 2, 24, 2], [26, 2, 28, 2], [28, 2, 29, 2],
  [11, 5, 12, 5], [14, 5, 15, 5], [17, 5, 18, 5], [11, 9, 12, 9], [14, 9, 15, 9], [17, 9, 18, 9],
  [21, 7, 23, 8], [26, 7, 28, 7], [24, 12, 27, 12], [13, 14, 16, 14], [19, 15, 20, 15], [0, 9, 0, 9], [28, 16, 29, 16], [10, 16, 11, 16],
];
const SLOTS: Record<string, [number, number, number][]> = {
  reading: [[24, 58, up], [56, 58, up], [88, 58, up], [24, 104, right], [88, 104, left], [56, 122, up]],
  planning: [[214, 46, up], [234, 46, up]],
  running: [[312, 58, up], [344, 58, up], [376, 58, up]],
  writing: [[192, 108, up], [240, 108, up], [288, 108, up], [192, 172, up], [240, 172, up], [288, 172, up]],
  searching: [[326, 132, right], [394, 132, left], [360, 154, up], [360, 104, down]],
  browsing: [[428, 138, up], [446, 138, up]],
  tooling: [[404, 218, up], [428, 218, up]],
  waiting: [[228, 244, up], [240, 244, up], [252, 244, up]],
  thinking: [[296, 248, down], [344, 248, down]],
  delegating: [[296, 202, right], [344, 202, left]],
  sleeping: [[29, 204, down], [61, 222, down], [93, 204, down]],
  idle: [[34, 184, downRight], [76, 186, down], [104, 228, left], [36, 232, right]],
};
const WARM = '255, 206, 140';
const SCREEN = '90, 255, 210';
const LIGHTS = [
  [65, 96, 34, WARM, 0.5],
  ...[312, 344, 376].map((x) => [x, 26, 22, '80, 255, 170', 0.22]),
  [445, 18, 10, '255, 110, 90', 0.35],
  ...[79, 143].flatMap((y) => [192, 240, 288].map((x) => [x, y, 20, SCREEN, 0.3])),
  [441, 104, 14, SCREEN, 0.3],
  [328, 230, 14, WARM, 0.45],
  [320, 200, 30, '90, 230, 255', 0.4],
  [10, 136, 48, WARM, 0.55],
];

test('the default layout blocks the tiles the hand-built lab blocked', () => {
  const expected = new Uint8Array(COLS * ROWS).fill(1, 0, COLS * 2);
  for (const [c0, r0, c1, r1] of SOLID) for (let r = r0!; r <= r1!; r++) for (let c = c0!; c <= c1!; c++) expected[r * COLS + c] = 1;
  assert.deepEqual(survey(DEFAULT_LAYOUT).solid, expected);
});

test('the default layout keeps every workstation slot and light of the hand-built lab', () => {
  const byActivity: Record<string, [number, number, number][]> = {};
  for (const s of survey(DEFAULT_LAYOUT).stations) (byActivity[s.activity] ??= []).push([s.x, s.y, s.face]);
  assert.deepEqual(byActivity, SLOTS);
  assert.deepEqual(DOOR, { x: 180, y: 40, face: down });
  assert.deepEqual(DEFAULT_LAYOUT.items.flatMap(lightsOf).map((l) => [l.x, l.y, l.r, l.rgb, l.a]), LIGHTS);
});

test('every default workstation is in reach of the door', () => {
  const { reach, stations, missing } = survey(DEFAULT_LAYOUT);
  assert.deepEqual(missing, []);
  for (const s of stations) assert.ok(onTile(reach, s.x, s.y), `${s.activity} at ${s.x},${s.y}`);
});

test('the default lab has one basement hatch in reach, walked over and blocking nothing', () => {
  const hatches = DEFAULT_LAYOUT.items.filter((i) => i.kind === 'hatch');
  assert.equal(hatches.length, 1);
  assert.equal(footprint(hatches[0]!), undefined);
  const { reach } = survey(DEFAULT_LAYOUT);
  for (const s of slotsOf(hatches[0]!)) assert.ok(onTile(reach, s.x, s.y));
  // a lab without its hatch is still a working lab: the basement is reached from the toolbar
  assert.deepEqual(survey(layout(DEFAULT_LAYOUT.items.filter((i) => i.kind !== 'hatch'))).missing, []);
});

test('the survey names the activities left without a workstation in reach', () => {
  const without = (kind: KindId) => layout(DEFAULT_LAYOUT.items.filter((i) => i.kind !== kind));
  assert.deepEqual(survey(without('desk')).missing, ['writing']);
  assert.deepEqual(survey(without('lounge')).missing, ['idle']);
  // plants on both sides of the door and a counter in front of it shut it in
  const shut = layout([{ kind: 'plant', x: 152, y: 16 }, { kind: 'plant', x: 192, y: 16 }, { kind: 'help-desk', x: 164, y: 32 }]);
  assert.ok(shut.items.every((_, i) => fits(shut.items, i)));
  assert.deepEqual(survey(shut).missing, WORK);
});

test('pieces stay clear of each other and of the door', () => {
  const items = DEFAULT_LAYOUT.items;
  assert.ok(items.every((_, i) => fits(items, i)), 'server racks share tiles but not pixels');
  const desk = items.findIndex((i) => i.kind === 'desk');
  const moved = items.map((item, i) => (i === desk ? { ...item, x: item.x + 32 } : item));
  assert.equal(fits(moved, desk), false, 'onto the next desk');
  assert.equal(fits([{ kind: 'plant', x: 172, y: 16 }], 0), false, 'in the doorway');
  assert.equal(fits([{ kind: 'lounge', x: 160, y: 32 }], 0), true, 'rugs block nothing');
});

test('no piece stands on its own slots, flipped or not, wherever it goes', () => {
  for (const kind of Object.keys(KINDS) as KindId[]) {
    for (const flip of [false, true]) {
      for (let dx = 0; dx < 16; dx++) {
        for (let dy = 0; dy < 16; dy++) {
          const item: Placed = { kind, x: 200 + dx, y: 100 + dy, flip };
          const { solid } = survey(layout([item]));
          for (const s of slotsOf(item)) assert.ok(!onTile(solid, s.x, s.y), `${kind} at +${dx},+${dy}${flip ? ' flipped' : ''}`);
        }
      }
    }
  }
});

test('a flip mirrors slots, lights and blocked pixels around the middle of the piece', () => {
  const radio: Placed = { kind: 'radio', x: 420, y: 88 };
  const flipped = { ...radio, flip: true };
  assert.deepEqual(slotsOf(flipped), [{ x: 444, y: 138, face: up }, { x: 426, y: 138, face: up }]);
  assert.equal(lightsOf(flipped)[0]!.x, 431);
  assert.deepEqual(footprint(flipped), footprint(radio));
  const faces = slotsOf({ kind: 'lounge', x: 12, y: 168, flip: true }).map((s) => s.face);
  assert.deepEqual(faces, [DIR.downLeft, down, right, left]);
});

test('items are kept in the room, flat ones and blocked tiles below the wall', () => {
  assert.deepEqual(clampItem({ kind: 'bookshelf', x: -40, y: 900 }), { kind: 'bookshelf', x: 0, y: 210 });
  assert.deepEqual(clampItem({ kind: 'bookshelf', x: 8, y: 0 }), { kind: 'bookshelf', x: 8, y: 4 });
  assert.deepEqual(clampItem({ kind: 'lounge', x: 400, y: 10 }), { kind: 'lounge', x: 376, y: 32 });
  for (const item of DEFAULT_LAYOUT.items) assert.deepEqual(clampItem(item), item);
});

test('wall pieces stay on the wall, clear of its fixtures and of each other, and block nothing', () => {
  assert.deepEqual(clampItem({ kind: 'poster', x: 40, y: 120 }), { kind: 'poster', x: 40, y: 14 }, 'pulled up from the floor');
  assert.deepEqual(clampItem({ kind: 'poster', x: -9, y: -9 }), { kind: 'poster', x: 0, y: 4 }, 'below the ceiling trim');
  assert.deepEqual(clampItem({ kind: 'wall-shelf', x: 900, y: 8, flip: true }), { kind: 'wall-shelf', x: 454, y: 8, flip: true });
  assert.deepEqual(clampItem({ kind: 'neon-sign', x: 40, y: 120, flip: true }), { kind: 'neon-sign', x: 40, y: 12, flip: true }, 'neon sign stays on the wall and keeps flip');
  assert.equal(fits([{ kind: 'poster', x: 40, y: 8 }], 0), true);
  for (const x of [112, 154, 176, 220, 270, 404]) assert.equal(fits([{ kind: 'painting', x, y: 8 }], 0), false, `on a fixture at ${x}`);
  assert.equal(fits([{ kind: 'poster', x: 40, y: 8 }, { kind: 'painting', x: 48, y: 10 }], 1), false, 'on another wall piece');
  assert.equal(fits([{ kind: 'bookshelf', x: 32, y: 4 }, { kind: 'poster', x: 40, y: 8 }], 1), true, 'furniture stands in front of the wall');
  assert.equal(fits([{ kind: 'poster', x: 40, y: 8 }, { kind: 'bookshelf', x: 32, y: 4 }], 1), true);
  assert.deepEqual(survey(layout([{ kind: 'wall-shelf', x: 60, y: 8 }])).solid, survey(layout([])).solid);
  const clean = cleanLayout(layout([{ kind: 'poster', x: 40, y: 200 }, { kind: 'painting', x: 210, y: 8 }]));
  assert.deepEqual(clean?.items, [{ kind: 'poster', x: 40, y: 14 }], 'moved up, and dropped from the whiteboard');
});

test('the wall mirror is a thin wall decoration, clamped and flipped on the wall', () => {
  const kind = KINDS['wall-mirror'];
  assert.equal(kind.deco, true);
  assert.equal(kind.wall, true);
  assert.equal(kind.solid, undefined, 'blocks nothing');
  assert.deepEqual(kind.slots, []);
  assert.ok(kind.box.h <= 26, 'no taller than about 26 pixels');
  assert.deepEqual(clampItem({ kind: 'wall-mirror', x: 40, y: 120, flip: true }), { kind: 'wall-mirror', x: 40, y: 7, flip: true }, 'stays on the wall and keeps flip');
  assert.deepEqual(clampItem({ kind: 'wall-mirror', x: -9, y: -9 }), { kind: 'wall-mirror', x: 0, y: 4 }, 'below the ceiling trim');
  assert.deepEqual(clampItem({ kind: 'wall-mirror', x: 900, y: 120 }), { kind: 'wall-mirror', x: 459, y: 7 }, 'kept at the right edge');
  assert.equal(fits([{ kind: 'wall-mirror', x: 40, y: 6 }], 0), true, 'hangs on free wall');
  for (const x of [112, 154, 176, 220, 270, 404]) assert.equal(fits([{ kind: 'wall-mirror', x, y: 6 }], 0), false, `on a fixture at ${x}`);
  assert.equal(fits([{ kind: 'poster', x: 40, y: 6 }, { kind: 'wall-mirror', x: 44, y: 6 }], 1), false, 'on another wall piece');
  assert.deepEqual(survey(layout([{ kind: 'wall-mirror', x: 40, y: 6, flip: true }])).solid, survey(layout([])).solid);
  assert.deepEqual(cleanLayout(layout([{ kind: 'wall-mirror', x: 40, y: 200, flip: true }]))?.items, [{ kind: 'wall-mirror', x: 40, y: 7, flip: true }]);
});

test('stored and imported layouts are sanitized', () => {
  assert.deepEqual(cleanLayout(DEFAULT_LAYOUT), DEFAULT_LAYOUT);
  assert.deepEqual(cleanLayout(JSON.parse(JSON.stringify(DEFAULT_LAYOUT))), DEFAULT_LAYOUT);
  for (const bad of [undefined, null, 3, 'layout', [], {}, { ...DEFAULT_LAYOUT, version: 2 }, { ...DEFAULT_LAYOUT, items: {} }]) {
    assert.equal(cleanLayout(bad), undefined, JSON.stringify(bad));
  }
  const floor = DEFAULT_LAYOUT.floor;
  for (const rows of [floor.slice(1), [...floor.slice(1), floor[0]!.slice(1)], [...floor.slice(1), 7], 'w'.repeat(450)]) {
    assert.equal(cleanLayout({ version: 1, items: [], floor: rows }), undefined);
  }

  const clean = cleanLayout({
    version: 1,
    items: [
      { kind: 'desk', x: 100.4, y: 120, flip: true },
      { kind: 'desk', x: 104, y: 124 },
      { kind: 'spaceship', x: 10, y: 40 },
      { kind: '__proto__', x: 10, y: 40 },
      { kind: 'bin', x: '5', y: 40 },
      { kind: 'bin', x: Number.NaN, y: 40 },
      { kind: 'bin', x: 1e300, y: -1e300, flip: 'yes' },
      null,
    ],
    floor: [`zcmt${floor[0]!.slice(4)}`, ...floor.slice(1)],
  })!;
  assert.deepEqual(clean.items, [{ kind: 'desk', x: 100, y: 120, flip: true }, { kind: 'bin', x: 470, y: 28 }]);
  assert.equal(clean.floor[0], `wcmt${floor[0]!.slice(4)}`);

  const many = cleanLayout({ version: 1, items: Array.from({ length: 300 }, () => ({ kind: 'bin', x: 40, y: 40 })), floor })!;
  assert.equal(many.items.length, MAX_ITEMS);
});
