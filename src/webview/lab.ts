/** World renderer: integer-scaled pixel canvas with zoom, pan, layers and lighting. */
import type { Biome } from '../core/biome.ts';
import { FrameClock, FrameStats } from '../core/frame.ts';
import type { Layout } from '../core/layout.ts';
import { type SeasonChoice, seasonFor } from '../core/season.ts';
import type { Species } from '../core/species.ts';
import { SUN_MS, type Weather, weatherOf } from '../core/weather.ts';
import type { AgentView, ViewConfig } from '../shared/protocol.ts';
import { Actors } from './actors.ts';
import { Basement, type Machine } from './basement.ts';
import { drawText, label, LINE_HEIGHT, textWidth } from './font.ts';
import { activityLabel } from './panel.ts';
import { tr } from '../core/i18n.ts';
import { C, makeCanvas, Pix } from './pix.ts';
import { darkness, H, type Piece, Scene, W } from './scene.ts';
import { unlockSound } from './sound.ts';
import type { SpriteBank } from './sprites.ts';

const MAX_SCALE = 12;
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** The layout editor's handle on the lab, in world pixels. */
export interface EditHooks {
  /** A press on the lab: true takes the gesture, false lets the view pan. */
  down(x: number, y: number): boolean;
  /** The pointer moved, with the button held during a gesture the editor took. */
  move(x: number, y: number, held: boolean): void;
  /** The end of a gesture the editor took. */
  up(): void;
  /** Drawn over the lit lab. */
  draw(p: Pix): void;
}

export class Lab {
  readonly canvas = document.createElement('canvas');
  /** Forces the lab clock to this hour (fractional), for previews. */
  hour?: number;
  /** A Pokémon (its agent id) or the empty floor was clicked. */
  onSelect?: (id?: string) => void;
  /** A Pokémon (its agent id) was double-clicked. */
  onOpen?: (id: string) => void;
  /** The Pokédex button was pressed. */
  onDex?: () => void;
  /** Asked to turn sound effects on or off. */
  onSound?: (on: boolean) => void;
  /** The ✎ button was pressed. */
  onEdit?: () => void;
  /** The ⚙ button was pressed. */
  onSettings?: () => void;
  /** The Σ button was pressed. */
  onStats?: () => void;
  /** While set, the layout editor gets the pointer on the lab and draws over it. */
  edit?: EditHooks;
  private soundButton!: HTMLButtonElement;
  private basementButton!: HTMLButtonElement;
  private readonly basement = new Basement();
  /** The basement is shown instead of the lab. */
  private below = false;
  private machines: Machine[] = [];
  private hoverMachine?: Machine;
  readonly actors: Actors;
  private readonly ctx = this.canvas.getContext('2d')!;
  private readonly world: HTMLCanvasElement;
  private readonly pix: Pix;
  private seasonChoice: SeasonChoice = 'auto';
  private scene = new Scene();
  private timeOfDay: ViewConfig['timeOfDay'] = 'clock';
  /** The camera keeps the selected Pokémon in the middle. */
  private follow = false;
  private scale = 1;
  private ox = 0;
  private oy = 0;
  private fit = true;
  private hover?: Piece;
  /** A pan of the view, or a gesture the editor took. */
  private drag?: { x: number; y: number; ox: number; oy: number; moved: boolean; edit: boolean };
  private readonly pace = new FrameClock(30);
  /** The pending animation frame, none while the view is hidden. */
  private raf = 0;
  /** Forces the weather, for previews. */
  sky?: Weather['kind'];
  /** Measures each frame and shows the numbers, for the `perf` parameter of the dev harness. */
  perf?: FrameStats;
  private perfCanvas?: [HTMLCanvasElement, CanvasRenderingContext2D];
  /** Agents seen lately, gone ones included: their errors and test runs still count. */
  private readonly seen = new Map<string, AgentView>();
  /** Host clock minus this one. */
  private skew = 0;
  private target: Weather = { kind: 'clear', strength: 0 };
  /** The weather on screen, easing toward the target. */
  private readonly weather: Weather = { kind: 'clear', strength: 0 };
  private weatherAt = 0;
  private easedAt = 0;

  constructor(stage: HTMLElement, bank: SpriteBank, roster: Species[]) {
    this.actors = new Actors(this.scene, bank, roster);
    const [world, wctx] = makeCanvas(W, H);
    this.world = world;
    this.pix = new Pix(wctx);
    stage.append(this.canvas, this.toolbar());
    new ResizeObserver(() => this.resize()).observe(this.canvas);
    this.bindInput();
    // a hidden view draws nothing; messages still update the state meanwhile
    document.addEventListener('visibilitychange', () => this.pause(document.hidden));
    this.pause(document.hidden);
  }

  /** `now` is the host clock, which the transcript times follow. */
  update(agents: readonly AgentView[], now = Date.now()): void {
    this.actors.update(agents, performance.now());
    this.skew = now - Date.now();
    // the snapshot overwrites the agents still here, so those that left stay in the weather as done
    for (const [id, agent] of this.seen) if (agent.activity !== 'done') this.seen.set(id, { ...agent, activity: 'done' });
    for (const agent of agents) this.seen.set(agent.id, agent);
    this.retarget(performance.now());
    const owner = (a: AgentView) => this.actors.config.overrides[a.id]?.nickname ?? a.title;
    this.machines = agents.flatMap((a) => a.tasks.map((task) => ({ task, owner: owner(a), team: this.actors.teamOf(a.id) ?? C.pa3 })));
    const running = this.running();
    this.basementButton.textContent = running ? `▼${running}` : '▼';
  }

  private running(): number {
    return this.machines.filter((m) => m.task.endedAt === undefined).length;
  }

  /** Goes down to the basement or back up to the lab. */
  toggleBasement(below = !this.below): void {
    this.below = below;
    this.canvas.style.cursor = '';
    this.hoverMachine = undefined;
    this.hover = undefined;
    this.actors.hover = undefined;
    this.basementButton.setAttribute('aria-pressed', String(below));
  }

  configure(config: ViewConfig): void {
    this.soundButton.setAttribute('aria-pressed', String(config.sound));
    this.actors.configure(config, performance.now());
    this.timeOfDay = config.timeOfDay;
    this.pace.rate(config.frameRate);
  }

  /** The biome the lab is drawn in. */
  get biome(): Biome {
    return this.scene.biome;
  }

  /** Rebuilds the lab from a layout, in a biome; the Pokémon find their way in it. */
  show(layout: Layout, biome = this.scene.biome): void {
    const season = seasonFor(this.seasonChoice, new Date());
    if (layout === this.scene.layout && biome === this.scene.biome && season === this.scene.season) return;
    this.scene = new Scene(layout, biome, season);
    this.actors.setScene(this.scene);
    this.hover = undefined;
  }

  /** Picks the season: `auto` follows the calendar, looked at again as the lab draws. */
  setSeason(choice: SeasonChoice): void {
    this.seasonChoice = choice;
    this.show(this.scene.layout);
  }

  /** Selects an agent and follows its Pokémon, zooming in one step from the fitted view. */
  select(id?: string): void {
    this.actors.selected = id;
    this.follow = id !== undefined;
    if (id !== undefined && this.fit) this.zoomBy(1);
  }

  private clock(): Date {
    const date = new Date();
    const hour = this.hour ?? (this.timeOfDay === 'day' ? 12 : this.timeOfDay === 'night' ? 22 : undefined);
    if (hour !== undefined) date.setHours(Math.floor(hour), Math.round((hour % 1) * 60));
    return date;
  }

  private readonly frame = (now: number): void => {
    this.raf = requestAnimationFrame(this.frame);
    const dt = this.pace.tick(now);
    if (dt === undefined) return;
    const start = performance.now();
    this.actors.step(now, dt);
    this.render(now);
    if (this.perf) this.drawPerf(now, performance.now() - start);
  };

  /** Draw cost (mean and worst of the last frames, in ms) and frame rate, in the bottom left corner of the screen. */
  private drawPerf(now: number, cost: number): void {
    const stats = this.perf!;
    stats.record(now, cost);
    const { avg, worst, fps } = stats.summary();
    const text = `${avg.toFixed(1)} ms, max ${worst.toFixed(1)}, ${Math.round(fps)} fps`;
    const [canvas, ctx] = (this.perfCanvas ??= makeCanvas(textWidth(text) + 40, LINE_HEIGHT + 2));
    ctx.fillStyle = C.ink;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    drawText(new Pix(ctx), text, 1, 1, C.white);
    this.ctx.drawImage(canvas, 0, this.canvas.height - canvas.height * 2, canvas.width * 2, canvas.height * 2);
  }

  /** Stops the loop, or starts it again with no catch-up: one frame's step for the actors and the weather. */
  private pause(paused: boolean): void {
    cancelAnimationFrame(this.raf);
    this.raf = 0;
    if (paused) return;
    this.pace.reset();
    this.easedAt = performance.now();
    this.raf = requestAnimationFrame(this.frame);
  }

  private render(t: number): void {
    const p = this.pix;
    const date = this.clock();
    const dark = Math.max(darkness(date), this.scene.dim);
    this.actors.night = dark >= 0.75;
    const busy = this.actors.busy();
    if (t - this.weatherAt > 1000) this.retarget(t);
    this.ease(t);
    const still = this.actors.config.reducedMotion;
    // the furniture stands out while the layout is edited
    this.actors.dim = this.edit ? 0.35 : 1;
    if (this.below && !this.edit) {
      const now = Date.now() + this.skew;
      this.basement.draw(p, this.machines, t, now, still);
      if (this.hoverMachine) this.drawCard(this.basement.card(this.hoverMachine, now), this.hoverMachine);
      return this.present();
    }
    if (this.seasonChoice === 'auto' && seasonFor('auto', date) !== this.scene.season) this.show(this.scene.layout);
    p.ctx.drawImage(this.scene.background, 0, 0);
    // with reduced motion the furniture holds its first frame
    const ft = still ? 0 : t;
    this.scene.drawWall(p, ft, date, dark, busy, this.weather, still);
    this.scene.drawFloor(p, ft, busy);
    this.actors.drawShadows(p, t);
    // furniture and actors interleaved by their bottom edge
    const pieces = this.scene.sorted;
    const actors = this.actors.sorted();
    for (let i = 0, j = 0; i < pieces.length || j < actors.length; ) {
      const piece = pieces[i];
      const actor = actors[j];
      if (piece && (!actor || piece.y + piece.h <= actor.look.y)) this.scene.drawPiece(p, pieces[i++]!, ft, busy.has(piece));
      else this.actors.drawActor(p, actors[j++]!, t);
    }
    this.scene.light(p.ctx, date, dark, busy, t, this.weather, still);
    if (this.edit) this.edit.draw(p);
    else {
      this.drawHatch(t, still);
      this.actors.drawOverlay(p, t);
      if (this.hover && !this.actors.hover) this.drawHover(this.hover);
    }
    this.present();
  }

  /** Puts the world on screen, following the selected Pokémon. */
  private present(): void {
    if (this.follow) this.track();
    const { ctx, canvas } = this;
    ctx.imageSmoothingEnabled = false;
    ctx.fillStyle = C.ink;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(this.world, this.ox, this.oy, W * this.scale, H * this.scale);
  }

  /** The weather the workload calls for, unless forced or turned off. Agents whose last event is too old to matter are forgotten. */
  private retarget(t: number): void {
    this.weatherAt = t;
    const now = Date.now() + this.skew;
    for (const [id, agent] of this.seen) if (now - agent.lastEventAt > SUN_MS) this.seen.delete(id);
    if (this.sky) this.target = { kind: this.sky, strength: 1 };
    else this.target = this.actors.config.weather ? weatherOf([...this.seen.values()], now) : { kind: 'clear', strength: 0 };
  }

  /** Moves the weather on screen toward the target over about three seconds, out of the old kind before into a new one. */
  private ease(t: number): void {
    const step = Math.min(0.1, Math.max(0, t - this.easedAt) / 1000) / 3;
    this.easedAt = t;
    const shown = this.weather;
    if (shown.kind === this.target.kind) shown.strength += clamp(this.target.strength - shown.strength, -step, step);
    else shown.strength -= step;
    if (shown.strength > 0) return;
    // faded out: the next weather comes in from nothing
    shown.kind = this.target.kind;
    shown.strength = 0;
  }

  /** A lamp and the number of background tasks running, by each hatch, above the lighting so it reads at night. */
  private drawHatch(t: number, still: boolean): void {
    const running = this.running();
    if (!running) return;
    for (const piece of this.scene.pieces) {
      if (!piece.hatch) continue;
      const p = this.pix;
      const on = still || Math.floor(t / 600) % 2 === 0;
      p.rect(piece.x + piece.w - 4, piece.y + 2, 2, 2, on ? C.s4 : C.s2);
      const tag = label(String(running), C.s4);
      p.ctx.drawImage(tag, piece.x + piece.w, piece.y - 4);
    }
  }

  /** A small card for a basement machine, above or below it. */
  private drawCard(lines: [string, string][], m: Machine): void {
    const at = this.basement.place(m);
    if (!at) return;
    const p = this.pix;
    const tags = lines.map(([text, color]) => label(text, color));
    const w = Math.max(...tags.map((t) => t.width)) + 6;
    const h = tags.length * 9 + 5;
    const x = clamp(Math.round(at.x + 16 - w / 2), 2, W - w - 2);
    const y = at.y - h - 2 < 2 ? at.y + 58 : at.y - h - 2;
    p.rect(x, y, w, h, C.ink);
    p.rect(x + 1, y + 1, w - 2, h - 2, C.ink2);
    p.h(x + 1, y + 1, w - 2, C.shade);
    tags.forEach((t, i) => p.ctx.drawImage(t, x + 2, y + 2 + i * 9));
  }

  private drawHover(piece: Piece): void {
    const p = this.pix;
    const x1 = piece.x + piece.w - 1;
    const y1 = piece.y + piece.h - 1;
    for (const [cx, cy, dx, dy] of [[piece.x, piece.y, 1, 1], [x1, piece.y, -1, 1], [piece.x, y1, 1, -1], [x1, y1, -1, -1]] as const) {
      p.h(Math.min(cx, cx + dx * 2), cy, 3, C.y3);
      p.v(cx, Math.min(cy, cy + dy * 2), 3, C.y3);
    }
    const running = piece.hatch ? this.running() : 0;
    const name = tr(piece.name!);
    const text = piece.activity ? `${name} · ${activityLabel(piece.activity)}` : piece.hatch ? `${name} · ${running ? tr('{n} running', { n: running }) : tr('open the basement')}` : name;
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

  /** Eases the view toward the selected Pokémon. */
  private track(): void {
    const id = this.actors.selected;
    const at = id === undefined ? undefined : this.actors.position(id);
    if (!at || this.fit) return;
    const k = this.actors.config.reducedMotion ? 1 : 0.2;
    this.ox += (this.canvas.width / 2 - at.x * this.scale - this.ox) * k;
    this.oy += (this.canvas.height / 2 - at.y * this.scale - this.oy) * k;
    this.clampView();
  }

  /** Zooms one integer step around a canvas point (device pixels), the center by default. */
  private zoomBy(delta: number, mx = this.canvas.width / 2, my = this.canvas.height / 2): void {
    const next = clamp(this.scale + delta, 1, MAX_SCALE);
    if (next === this.scale) return;
    const wx = (mx - this.ox) / this.scale;
    const wy = (my - this.oy) / this.scale;
    this.scale = next;
    this.ox = Math.round(mx - wx * next);
    this.oy = Math.round(my - wy * next);
    this.fit = false;
    this.clampView();
  }

  private refit(): void {
    this.fit = true;
    this.follow = false;
    this.fitView();
  }

  private toolbar(): HTMLElement {
    const bar = document.createElement('div');
    bar.className = 'tools';
    const tools: [string, string, () => void][] = [
      ['−', tr('Zoom out'), () => this.zoomBy(-1)],
      ['+', tr('Zoom in'), () => this.zoomBy(1)],
      ['⤢', tr('Fit the lab (double-click)'), () => this.refit()],
      [tr('Dex'), 'Pokédex', () => this.onDex?.()],
      ['Σ', tr('Session statistics'), () => this.onStats?.()],
      ['▼', tr('Basement: background tasks (click the hatch)'), () => this.toggleBasement()],
      ['✎', tr('Edit the lab layout'), () => this.onEdit?.()],
      ['⚙', tr('Settings'), () => this.onSettings?.()],
    ];
    for (const [text, title, run] of tools) {
      const button = document.createElement('button');
      button.textContent = text;
      button.title = title;
      button.setAttribute('aria-label', title);
      button.addEventListener('click', run);
      bar.append(button);
      if (text === '▼') {
        this.basementButton = button;
        button.setAttribute('aria-pressed', 'false');
      }
    }
    this.soundButton = document.createElement('button');
    this.soundButton.className = 'sound';
    this.soundButton.textContent = '♪';
    this.soundButton.title = tr('Sound effects');
    this.soundButton.setAttribute('aria-label', tr('Sound effects'));
    this.soundButton.setAttribute('aria-pressed', 'false');
    this.soundButton.addEventListener('click', () => {
      unlockSound();
      this.onSound?.(this.soundButton.getAttribute('aria-pressed') !== 'true');
    });
    bar.append(this.soundButton);
    return bar;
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
        const r = this.ratio();
        this.zoomBy(e.deltaY < 0 ? 1 : -1, e.offsetX * r, e.offsetY * r);
      },
      { passive: false },
    );
    c.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      const edit = this.edit?.down(...this.toWorld(e)) ?? false;
      this.drag = { x: e.clientX, y: e.clientY, ox: this.ox, oy: this.oy, moved: false, edit };
      c.setPointerCapture(e.pointerId);
      if (!edit) c.classList.add('dragging');
    });
    c.addEventListener('pointermove', (e) => {
      const [x, y] = this.toWorld(e);
      if (this.drag?.edit) return this.edit?.move(x, y, true);
      if (this.drag) {
        // a few pixels of jitter still count as a click
        if (!this.drag.moved && Math.hypot(e.clientX - this.drag.x, e.clientY - this.drag.y) < 4) return;
        this.drag.moved = true;
        this.follow = false;
        const r = this.ratio();
        this.ox = this.drag.ox + (e.clientX - this.drag.x) * r;
        this.oy = this.drag.oy + (e.clientY - this.drag.y) * r;
        this.fit = false;
        this.clampView();
        return;
      }
      if (this.edit) return this.edit.move(x, y, false);
      if (this.below) {
        this.hoverMachine = this.basement.machineAt(x, y);
        c.style.cursor = this.basement.onLadder(x, y) ? 'pointer' : '';
        return;
      }
      this.actors.hover = this.actors.actorAt(x, y)?.id;
      this.hover = this.scene.pieceAt(x, y);
    });
    const end = () => {
      const drag = this.drag;
      this.drag = undefined;
      c.classList.remove('dragging');
      if (drag?.edit) this.edit?.up();
      return drag;
    };
    c.addEventListener('pointerup', (e) => {
      const drag = end();
      if (!drag || drag.moved || drag.edit || this.edit) return;
      const [x, y] = this.toWorld(e);
      if (this.below) {
        if (this.basement.onLadder(x, y)) this.toggleBasement(false);
        return;
      }
      const id = this.actors.actorAt(x, y)?.id;
      if (!id && this.scene.pieceAt(x, y)?.hatch) return this.toggleBasement(true);
      this.onSelect?.(id);
    });
    c.addEventListener('pointercancel', end);
    c.addEventListener('pointerleave', () => {
      this.hover = undefined;
      this.hoverMachine = undefined;
      this.actors.hover = undefined;
      // off the room: the editor drops its preview
      if (!this.drag) this.edit?.move(-1, -1, false);
    });
    c.addEventListener('dblclick', (e) => {
      const id = this.edit ? undefined : this.actors.actorAt(...this.toWorld(e))?.id;
      if (id) this.onOpen?.(id);
      else this.refit();
    });
  }
}
