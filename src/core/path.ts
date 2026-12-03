/** Eight-direction A* on a tile grid, without cutting corners past blocked tiles. */

export interface Grid {
  cols: number;
  rows: number;
  /** Non-zero for blocked tiles, `row * cols + col`. */
  solid: ArrayLike<number>;
}

export type Tile = readonly [col: number, row: number];

const STEPS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]] as const;

export function free(g: Grid, c: number, r: number): boolean {
  return c >= 0 && r >= 0 && c < g.cols && r < g.rows && !g.solid[r * g.cols + c];
}

/** Closest free tile by breadth-first search. */
export function nearestFree(g: Grid, c: number, r: number): Tile | undefined {
  const seen = new Set<number>();
  const queue: Tile[] = [[c, r]];
  for (let i = 0; i < queue.length; i++) {
    const [x, y] = queue[i]!;
    if (free(g, x, y)) return [x, y];
    for (const [dx, dy] of STEPS.slice(0, 4)) {
      const nx = x + dx;
      const ny = y + dy;
      const k = ny * g.cols + nx;
      if (nx < 0 || ny < 0 || nx >= g.cols || ny >= g.rows || seen.has(k)) continue;
      seen.add(k);
      queue.push([nx, ny]);
    }
  }
  return undefined;
}

/**
 * Tiles findPath can reach from a free tile, set to 1 at `row * cols + col`. A diagonal step needs both
 * straight steps free, so straight steps alone reach the same tiles.
 */
export function reachable(g: Grid, [c, r]: Tile): Uint8Array {
  const seen = new Uint8Array(g.cols * g.rows);
  const queue: Tile[] = [];
  const visit = (x: number, y: number) => {
    if (!free(g, x, y) || seen[y * g.cols + x]) return;
    seen[y * g.cols + x] = 1;
    queue.push([x, y]);
  };
  visit(c, r);
  for (let i = 0; i < queue.length; i++) {
    const [x, y] = queue[i]!;
    for (const [dx, dy] of STEPS.slice(0, 4)) visit(x + dx, y + dy);
  }
  return seen;
}

/** Tiles from `from` (excluded) to `to` (included), or undefined when unreachable. */
export function findPath(g: Grid, from: Tile, to: Tile): Tile[] | undefined {
  const n = g.cols * g.rows;
  const start = from[1] * g.cols + from[0];
  const goal = to[1] * g.cols + to[0];
  if (!free(g, to[0], to[1])) return undefined;
  if (start === goal) return [];
  const cost = new Float64Array(n).fill(Infinity);
  const prev = new Int32Array(n).fill(-1);
  const done = new Uint8Array(n);
  const h = (k: number) => {
    const dx = Math.abs((k % g.cols) - to[0]);
    const dy = Math.abs(Math.floor(k / g.cols) - to[1]);
    return Math.max(dx, dy) + (Math.SQRT2 - 1) * Math.min(dx, dy);
  };
  const open = [start];
  cost[start] = 0;
  while (open.length) {
    // ponytail: linear scan of the open list, fine for a few hundred tiles; use a heap for big maps
    let best = 0;
    for (let i = 1; i < open.length; i++) if (cost[open[i]!]! + h(open[i]!) < cost[open[best]!]! + h(open[best]!)) best = i;
    const k = open.splice(best, 1)[0]!;
    if (k === goal) break;
    if (done[k]) continue;
    done[k] = 1;
    const x = k % g.cols;
    const y = Math.floor(k / g.cols);
    for (const [dx, dy] of STEPS) {
      const nx = x + dx;
      const ny = y + dy;
      if (!free(g, nx, ny)) continue;
      if (dx && dy && (!free(g, x + dx, y) || !free(g, x, y + dy))) continue;
      const nk = ny * g.cols + nx;
      const c = cost[k]! + (dx && dy ? Math.SQRT2 : 1);
      if (c >= cost[nk]!) continue;
      cost[nk] = c;
      prev[nk] = k;
      open.push(nk);
    }
  }
  if (prev[goal] === -1) return undefined;
  const out: Tile[] = [];
  for (let k = goal; k !== start; k = prev[k]!) out.push([k % g.cols, Math.floor(k / g.cols)]);
  return out.reverse();
}
