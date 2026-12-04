/** The basement under the lab: one machine per background task, the ladder up, its own dim lighting. */
import { TASK_LINGER_MS } from '../core/agents.ts';
import type { BgTask } from '../shared/protocol.ts';
import * as art from './art.ts';
import { label } from './font.ts';
import { tr } from '../core/i18n.ts';
import { C, hash, type Pix } from './pix.ts';
import { SCREEN, WARM } from '../core/layout.ts';
import { H, poolOf, W } from './scene.ts';

/** A background task with who started it. */
export interface Machine {
  task: BgTask;
  owner: string;
  team: string;
}

const WALL_H = 40;
const LADDER = { x: 228, y: 0, w: 24, h: 60 };
const GRID = { cols: 4, rows: 3, x: 16, y: 60, w: 112, h: 70 };
const MAX = GRID.cols * GRID.rows;
/** An ended machine shows how it went this long, then fades out until the task leaves. */
const HOLD_MS = 10_000;
const BULB = { x: LADDER.x + 12, y: 30, r: 70, rgb: WARM, a: 0.5 };
const FAILED = '255, 90, 80';

const clip = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

/** Running tasks first, then the latest ended, oldest first within each. */
const order = (a: Machine, b: Machine) => Number(a.task.endedAt !== undefined) - Number(b.task.endedAt !== undefined) || a.task.startedAt - b.task.startedAt;

export class Basement {
  private bg?: HTMLCanvasElement;
  private placed: { m: Machine; x: number; y: number }[] = [];
  private readonly sprites = { shell: art.terminalCabinet(), monitor: art.monitorCabinet() };

  /** `t` drives the animations, `now` is the transcript clock the task times follow. */
  draw(p: Pix, machines: readonly Machine[], t: number, now: number, still: boolean): void {
    this.bg ??= art.sprite(W, H, (b) => {
      art.concreteFloor(b, 0, WALL_H, W, H - WALL_H, 29);
      art.stoneWall(b, W, WALL_H, 17);
      b.rect(0, WALL_H, W, 2, 'rgba(10, 8, 24, 0.3)');
      art.ceilingLadder(b, LADDER.x, LADDER.h);
      b.ellipse(LADDER.x + 12, LADDER.h, 12, 2, 'rgba(10, 8, 24, 0.3)');
      art.roomEdges(b, W, H);
    });
    const g = p.ctx;
    g.drawImage(this.bg, 0, 0);
    const tt = still ? 0 : t;
    const sorted = [...machines].sort(order);
    this.placed = sorted.slice(0, MAX).map((m, i) => {
      const [col, row] = [i % GRID.cols, Math.floor(i / GRID.cols)];
      return { m, x: GRID.x + col * GRID.w + (GRID.w - 32) / 2, y: GRID.y + row * GRID.h };
    });
    const lights: { x: number; y: number; rgb: string; a: number }[] = [];
    for (const { m, x, y } of this.placed) {
      const { task } = m;
      const state = task.endedAt === undefined ? 'run' : task.failed ? 'fail' : 'ok';
      g.globalAlpha = task.endedAt === undefined ? 1 : 1 - clamp01((now - task.endedAt - HOLD_MS) / (TASK_LINGER_MS - HOLD_MS));
      art.contactShadow(g, x, y + 35, 32);
      g.drawImage(this.sprites[task.kind], x, y);
      art.machineFace(p, x, y, task.kind, state, hash(task.id) % 97, tt);
      const name = label(clip(task.label, 24), state === 'fail' ? C.r4 : C.pa3);
      const owner = label(clip(m.owner, 22), m.team);
      g.drawImage(name, Math.round(x + 16 - name.width / 2), y + 38);
      g.drawImage(owner, Math.round(x + 16 - owner.width / 2), y + 47);
      if (state !== 'ok') lights.push({ x: x + 16, y: y + 12, rgb: state === 'fail' ? FAILED : SCREEN, a: 0.45 * g.globalAlpha });
      g.globalAlpha = 1;
    }
    if (!machines.length) {
      const empty = label(tr('No background tasks'), C.m4);
      g.drawImage(empty, Math.round(W / 2 - empty.width / 2), 150);
    }
    if (sorted.length > MAX) {
      const more = label(tr('+{n} more', { n: sorted.length - MAX }), C.m5);
      g.drawImage(more, W - more.width - 6, H - more.height - 5);
    }
    // underground: the same dim light day and night, the bulb and the screens light it
    g.globalCompositeOperation = 'multiply';
    g.fillStyle = 'rgb(118, 124, 176)';
    g.fillRect(0, 0, W, H);
    g.globalCompositeOperation = 'lighter';
    const flicker = still ? 1 : 0.96 + Math.sin(t / 130) * 0.02 + Math.sin(t / 47) * 0.02;
    for (const l of [{ ...BULB, a: BULB.a * flicker }, ...lights.map((l) => ({ ...l, r: 22 }))]) {
      const pool = poolOf(l);
      g.globalAlpha = l.a;
      g.drawImage(pool, l.x - l.r, l.y - pool.height / 2);
    }
    g.globalAlpha = 1;
    g.globalCompositeOperation = 'source-over';
  }

  /** Where a machine stands, as last drawn. */
  place(m: Machine): { x: number; y: number } | undefined {
    return this.placed.find((p) => p.m.task.id === m.task.id);
  }

  machineAt(x: number, y: number): Machine | undefined {
    return this.placed.find((m) => x >= m.x - 4 && x < m.x + 36 && y >= m.y && y < m.y + 56)?.m;
  }

  onLadder(x: number, y: number): boolean {
    return x >= LADDER.x - 4 && x < LADDER.x + LADDER.w + 4 && y >= LADDER.y && y < LADDER.y + LADDER.h;
  }

  /** Lines of the card for a machine: the full label, its state, who started it. */
  card(m: Machine, now: number): [string, string][] {
    const { task } = m;
    const mins = Math.max(0, Math.round(((task.endedAt ?? now) - task.startedAt) / 60_000));
    const state = task.endedAt === undefined ? tr('running for {time}', { time: `${mins} min` }) : task.failed ? tr('failed') : tr('ended');
    return [
      [clip(task.label, 48), C.pa3],
      [`${task.kind === 'monitor' ? tr('Monitor') : tr('Background command')} · ${state}`, task.failed ? C.r4 : C.y4],
      [tr('Started by {name}', { name: clip(m.owner, 30) }), m.team],
    ];
  }
}
