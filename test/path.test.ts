import assert from 'node:assert/strict';
import { test } from 'node:test';
import { findPath, free, type Grid, nearestFree, reachable } from '../src/core/path.ts';

/** `#` blocked, `.` free. */
const grid = (rows: string[]): Grid => ({ cols: rows[0]!.length, rows: rows.length, solid: [...rows.join('')].map((c) => (c === '#' ? 1 : 0)) });

test('paths go around walls without cutting corners', () => {
  const g = grid(['.....', '.###.', '...#.', '.....']);
  const path = findPath(g, [0, 0], [2, 2])!;
  assert.deepEqual(path.at(-1), [2, 2]);
  let [x, y] = [0, 0];
  for (const [nx, ny] of path) {
    assert.ok(Math.abs(nx - x) <= 1 && Math.abs(ny - y) <= 1, 'one step at a time');
    if (nx !== x && ny !== y) assert.ok(free(g, nx, y) && free(g, x, ny), `corner cut at ${nx},${ny}`);
    [x, y] = [nx, ny];
  }
  assert.equal(path.length, 4, 'down the left side, no diagonal past the wall corner');
});

test('diagonal shortcuts, unreachable goals and nearest free tile', () => {
  assert.equal(findPath(grid(['....', '....', '....']), [0, 0], [2, 2])!.length, 2);
  assert.equal(findPath(grid(['.#.', '##.', '...']), [0, 0], [2, 2]), undefined);
  assert.equal(findPath(grid(['..', '.#']), [0, 0], [1, 1]), undefined, 'blocked goal');
  assert.deepEqual(findPath(grid(['..']), [1, 0], [1, 0]), []);
  assert.deepEqual(nearestFree(grid(['###', '#..']), 0, 0), [1, 1]);
});

test('reachable tiles are the ones findPath reaches', () => {
  // a seeded maze with walled-off pockets: 70 of its 76 free tiles are in reach
  let seed = 7;
  const rand = () => ((seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31);
  const g = grid(Array.from({ length: 9 }, () => Array.from({ length: 13 }, () => (rand() < 0.35 ? '#' : '.')).join('')));
  const from: [number, number] = [6, 4];
  (g.solid as number[])[from[1] * g.cols + from[0]] = 0;
  const seen = reachable(g, from);
  for (let r = 0; r < g.rows; r++) for (let c = 0; c < g.cols; c++) assert.equal(seen[r * g.cols + c] === 1, findPath(g, from, [c, r]) !== undefined, `${c},${r}`);
  assert.deepEqual([...reachable(grid(['#.']), [0, 0])], [0, 0], 'nothing from a blocked tile');
});
