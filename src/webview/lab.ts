/** World renderer: integer-scaled pixel canvas with zoom, pan, layers and lighting. */
import type { Species } from '../core/species.ts';
import type { AgentView, ViewConfig } from '../shared/protocol.ts';
import { Actors } from './actors.ts';
import { label } from './font.ts';
import { ACTIVITY_LABEL } from './panel.ts';
import { C, makeCanvas, Pix } from './pix.ts';
import { darkness, H, type Piece, Scene, W } from './scene.ts';
import type { SpriteBank } from './sprites.ts';

const FPS = 30;
const MAX_SCALE = 12;
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

export class Lab {
  readonly canvas = document.createElement('canvas');
  /** Forces the lab clock to this hour (fractional), for previews. */
  hour?: number;
  private readonly ctx = this.canvas.getContext('2d')!;
  private readonly world: HTMLCanvasElement;
  private readonly pix: Pix;
  private readonly scene = new Scene();
  private readonly actors: Actors;
  private scale = 1;
  private ox = 0;
  private oy = 0;
  private fit = true;
  private hover?: Piece;
  private drag?: { x: number; y: number; ox: number; oy: number };
  private last = 0;

  constructor(stage: HTMLElement, bank: SpriteBank, roster: Species[]) {
    this.actors = new Actors(this.scene, bank, roster);
    const [world, wctx] = makeCanvas(W, H);
    this.world = world;
    this.pix = new Pix(wctx);
    stage.append(this.canvas);
    new ResizeObserver(() => this.resize()).observe(this.canvas);
    this.bindInput();
    requestAnimationFrame(this.frame);
  }

  update(agents: readonly AgentView[]): void {
    this.actors.update(agents, performance.now());
  }

  configure(config: ViewConfig): void {
    this.actors.effect = config.spawnEffect;
  }

  private clock(): Date {
    const date = new Date();
    if (this.hour !== undefined) date.setHours(Math.floor(this.hour), Math.round((this.hour % 1) * 60));
    return date;
  }

  private readonly frame = (now: number): void => {
    requestAnimationFrame(this.frame);
    if (document.hidden || now - this.last < 1000 / FPS - 2) return;
    this.actors.step(now, Math.min(0.1, (now - this.last) / 1000));
    this.last = now;
    this.render(now);
  };

  private render(t: number): void {
    const p = this.pix;
    const date = this.clock();
    const dark = darkness(date);
    const busy = this.actors.busy();
    p.ctx.drawImage(this.scene.background, 0, 0);
    this.scene.drawWall(p, t, date, dark, busy);
    this.scene.drawFloor(p, t, busy);
    this.actors.drawShadows(p);
    // furniture and actors interleaved by their bottom edge
    const pieces = this.scene.sorted;
    const actors = this.actors.sorted();
    for (let i = 0, j = 0; i < pieces.length || j < actors.length; ) {
      const piece = pieces[i];
      const actor = actors[j];
      if (piece && (!actor || piece.y + piece.h <= actor.look.y)) this.scene.drawPiece(p, pieces[i++]!, t, busy.has(piece));
      else this.actors.drawActor(p, actors[j++]!, t);
    }
    this.scene.light(p.ctx, dark, busy, t);
    this.actors.drawOverlay(p, t);
    if (this.hover && !this.actors.hover) this.drawHover(this.hover);

    const { ctx, canvas } = this;
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = C.ink;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(this.world, this.ox, this.oy, W * this.scale, H * this.scale);
  }

  private drawHover(piece: Piece): void {
    const p = this.pix;
    const x1 = piece.x + piece.w - 1;
    const y1 = piece.y + piece.h - 1;
    for (const [cx, cy, dx, dy] of [[piece.x, piece.y, 1, 1], [x1, piece.y, -1, 1], [piece.x, y1, 1, -1], [x1, y1, -1, -1]] as const) {
      p.h(Math.min(cx, cx + dx * 2), cy, 3, C.y3);
      p.v(cx, Math.min(cy, cy + dy * 2), 3, C.y3);
    }
    const text = piece.activity ? `${piece.name} · ${ACTIVITY_LABEL[piece.activity]}` : piece.name!;
    const tag = label(text, C.y4);
    const lx = clamp(Math.round(piece.x + piece.w / 2 - tag.width / 2), 2, W - tag.width - 2);
    const ly = piece.y < 14 ? piece.y + piece.h + 2 : piece.y - tag.height - 1;
    p.ctx.drawImage(tag, lx, ly);
  }

  private resize(): void {
    const dpr = window.devicePixelRatio || 1;
    this.canvas.width = Math.max(1, Math.round(this.canvas.clientWidth * dpr));
    this.canvas.height = Math.max(1, Math.round(this.canvas.clientHeight * dpr));
    if (this.fit) this.fitView();
    else this.clampView();
    this.render(performance.now());
  }

  /** Largest integer scale that shows at least 90% of the world in both directions. */
  private fitView(): void {
    const { width, height } = this.canvas;
    this.scale = Math.max(1, Math.floor(Math.min(width / (W * 0.9), height / (H * 0.9))));
    this.ox = Math.round((width - W * this.scale) / 2);
    this.oy = Math.round((height - H * this.scale) / 2);
  }

  /** Keeps the world on screen: centered slack when smaller, no empty border when larger. */
  private clampView(): void {
    const { width, height } = this.canvas;
    const sw = W * this.scale;
    const sh = H * this.scale;
    this.ox = Math.round(clamp(this.ox, Math.min(0, width - sw), Math.max(0, width - sw)));
    this.oy = Math.round(clamp(this.oy, Math.min(0, height - sh), Math.max(0, height - sh)));
  }

  /** Canvas pixel ratio: device pixels per CSS pixel of the element. */
  private ratio(): number {
    return this.canvas.width / Math.max(1, this.canvas.clientWidth);
  }

  private toWorld(e: MouseEvent): [number, number] {
    const r = this.ratio();
    return [Math.floor((e.offsetX * r - this.ox) / this.scale), Math.floor((e.offsetY * r - this.oy) / this.scale)];
  }

  private bindInput(): void {
    const c = this.canvas;
    c.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault();
        const next = clamp(this.scale + (e.deltaY < 0 ? 1 : -1), 1, MAX_SCALE);
        if (next === this.scale) return;
        const r = this.ratio();
        const mx = e.offsetX * r;
        const my = e.offsetY * r;
        const wx = (mx - this.ox) / this.scale;
        const wy = (my - this.oy) / this.scale;
        this.scale = next;
        this.ox = Math.round(mx - wx * next);
        this.oy = Math.round(my - wy * next);
        this.fit = false;
        this.clampView();
      },
      { passive: false },
    );
    c.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      this.drag = { x: e.clientX, y: e.clientY, ox: this.ox, oy: this.oy };
      c.setPointerCapture(e.pointerId);
      c.classList.add('dragging');
    });
    c.addEventListener('pointermove', (e) => {
      if (this.drag) {
        const r = this.ratio();
        this.ox = this.drag.ox + (e.clientX - this.drag.x) * r;
        this.oy = this.drag.oy + (e.clientY - this.drag.y) * r;
        this.fit = false;
        this.clampView();
        return;
      }
      const [x, y] = this.toWorld(e);
      this.actors.hover = this.actors.actorAt(x, y)?.id;
      this.hover = this.scene.pieceAt(x, y);
    });
    const end = () => {
      this.drag = undefined;
      c.classList.remove('dragging');
    };
    c.addEventListener('pointerup', end);
    c.addEventListener('pointercancel', end);
    c.addEventListener('pointerleave', () => {
      this.hover = undefined;
      this.actors.hover = undefined;
    });
    c.addEventListener('dblclick', () => {
      this.fit = true;
      this.fitView();
    });
  }
}
