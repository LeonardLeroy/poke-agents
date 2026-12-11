/** Pokémon actors: one per agent, walking to workstations and animating what their agent does. */
import { type Item, itemOf } from '../core/activity.ts';
import { animMs, frameAt } from '../core/animdata.ts';
import { type Boost, nextBoost, runningTeam } from '../core/boost.ts';
import { DOOR } from '../core/layout.ts';
import { findPath, free, type Grid, nearestFree, type Tile } from '../core/path.ts';
import { evolveTo } from '../core/progress.ts';
import { findSpecies, type Fx, nocturnal, ofGenerations, ofTypes, pickSpecies, type Species, spriteKey, TYPE_FX, withForm } from '../core/species.ts';
import { type Activity, type AgentView, DEFAULT_CONFIG, type SpawnEffect, type ViewConfig } from '../shared/protocol.ts';
import { drawBubble, drawIcon, type IconName, label } from './font.ts';
import { activityLabel } from './panel.ts';
import { tr } from '../core/i18n.ts';
import { C, hash, makeCanvas, type Pix } from './pix.ts';
import { COLS, DIR, type Dir, H, type Piece, ROWS, type Scene, TILE, W } from './scene.ts';
import type { Sheet, SpriteBank, SpriteSet } from './sprites.ts';

const SPEED = 46;
const SPAWN_MS = 700;
const CHEER_MS = 1400;
const RECALL_MS = 650;
const FADE_MS = 500;
const HURT_MS = 2500;
/** Thinking for longer than this sends an agent to the meditation corner; most pauses between two tools are shorter. */
const THINK_MS = 8000;
/** White pulses quicken for the first half, the new form shows, then the white fades. */
const EVOLVE_MS = 1600;
/** Down the hatch and back up, when an agent starts, checks or stops a background task. */
const VISIT_MS = 4000;
/** A visit that cannot reach the hatch by then is dropped. */
const VISIT_GIVE_UP_MS = 20_000;
/** The mega boost aura pulses this fast and fades out this long after the team shrinks. */
const AURA_PULSE_MS = 900;
const AURA_FADE_MS = 700;
/** Corners of the faceted crystal the boost shards burst in: pointed crown, flat shoulders, long tip (unit radius). */
const CRYSTAL = [[0, -1], [0.55, -0.55], [0.7, 0.05], [0, 1], [-0.7, 0.05], [-0.55, -0.55]] as const;
const TEAM = [C.y3, C.b4, C.pk, C.g5, C.r4, C.p3, C.s4, C.w6];
const SHADOW = [[4, 2], [7, 3], [10, 4]] as const;
const OVERFLOW = [[-15, 9], [15, 9], [0, 15], [-20, -2], [20, -2], [-12, 20], [12, 20]] as const;
/** Type particles in the air around a Pokémon at work, on average, and the most alive at once overall. */
const FX_ALIVE = 3;
const MAX_SPARKS = 300;
/** Horizontal spread, upward speed, gravity (negative rises) and life of each particle kind. */
const FX_MOTION: Record<Fx, readonly [number, number, number, number]> = {
  spark: [24, -26, 90, 320],
  ember: [5, -16, -6, 1000],
  glow: [4, -9, -2, 1100],
  drop: [10, -18, 80, 650],
  leaf: [12, -5, 6, 1200],
  dust: [14, -6, 12, 500],
};
/** Activities that give off type particles. */
const WORKING = new Set<Activity>(['reading', 'writing', 'running', 'searching', 'browsing', 'planning', 'delegating', 'tooling', 'thinking']);

/** Gestures played from time to time at each workstation, first available wins. */
const ACTION: Partial<Record<Activity, readonly string[]>> = {
  reading: ['Nod', 'LookUp'],
  writing: ['Shoot', 'Attack', 'Nod'],
  running: ['Charge', 'Shoot', 'Nod'],
  searching: ['LookUp', 'Nod'],
  browsing: ['Shake', 'Nod', 'LookUp'],
  planning: ['Pose', 'Nod'],
  delegating: ['Charge', 'Pose'],
  waiting: ['Hop', 'Nod'],
  tooling: ['Strike', 'Attack', 'Shoot'],
  thinking: ['DeepBreath', 'Nod'],
  idle: ['Pose', 'Sit', 'Nod'],
};
const SLEEP = ['Sleep', 'EventSleep', 'Laying'];
/** Idle at night, day species yawn and nod off. */
const YAWN = ['DeepBreath', 'Sit', 'Nod'];
const HURT = ['Hurt', 'Pain', 'Shake'];
const CHEER = ['Pose', 'Hop', 'Nod'];
const BUBBLE: Partial<Record<Activity, IconName>> = {
  reading: 'book',
  writing: 'pencil',
  running: 'terminal',
  searching: 'magnifier',
  browsing: 'globe',
  planning: 'checklist',
  delegating: 'split',
  waiting: 'alert',
  tooling: 'wrench',
  thinking: 'dots',
  sleeping: 'sleep',
  done: 'check',
};
const BALL = { rows: ['.kkkkk.', 'krrrrwk', 'krrrrrk', 'kkkwkkk', 'kwwkwwk', 'kwwwwwk', '.kkkkk.'], pal: { k: C.ink, r: C.r3, w: C.white } };

interface Point {
  x: number;
  y: number;
}

interface Spot extends Point {
  face: Dir;
  /** Reservation key for workstation slots. */
  key?: string;
  piece?: Piece;
}

interface Look extends Point {
  alpha: number;
  /** Silhouette strength (0 to 1) and color. */
  white: number;
  tint: string;
  hidden: boolean;
}

interface Actor {
  id: string;
  agent: AgentView;
  species: Species;
  shiny: boolean;
  /** Parent's species for the family pick, kept when the parent leaves first. */
  parentSpecies?: Species;
  team: string;
  x: number;
  y: number;
  dir: Dir;
  path: Point[];
  goal?: Spot;
  activity?: Activity;
  action?: { name: string; start: number };
  nextAction: number;
  wanderAt: number;
  /** When a think that started on the spot moves to the meditation corner. */
  thinkAt?: number;
  born: number;
  entry: SpawnEffect | 'door' | 'instant';
  from: Point;
  flashAt?: number;
  /** Evolution under way: the species it grows into, swapped in halfway. */
  evolution?: { start: number; species: Species; shiny: boolean };
  leaving?: { start: number; kind: 'recall' | 'done' | 'exit' };
  /** Latest tool error seen (transcript clock) and until when the cross bubble shows. */
  hurtAt: number;
  hurtUntil: number;
  popped?: boolean;
  /** Species and shiny state last reported to the Pokédex. */
  shown?: string;
  /** The agent's last background task call already handled. */
  bgSeen: number;
  /** A trip to the basement: asked at `since`, down the ladder from `at`. */
  visit?: { since: number; at?: number };
  /** Orchestrators: sub-agents of the session running at the last update, and the mega boost they give. */
  crew: number;
  boost?: Boost;
  /** When the last boost ended, for the aura fade. */
  boostEnd?: number;
  look: Look;
}

interface Spark extends Point {
  vx: number;
  vy: number;
  born: number;
  life: number;
  color: string;
  /** Gravity, 30 when unset. */
  g?: number;
}

const clip = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);
const lerp = (a: number, b: number, k: number) => a + (b - a) * k;

/** Planning and long thinking wear a crystal; `thinkingMs` is the time spent thinking in the agent view. */
export function showsCrystal(activity: Activity, thinkingMs: number): boolean {
  return activity === 'planning' || (activity === 'thinking' && thinkingMs >= THINK_MS);
}

function dirOf(dx: number, dy: number, fallback: Dir): Dir {
  if (Math.abs(dx) < 0.01 && Math.abs(dy) < 0.01) return fallback;
  const sector = Math.round(Math.atan2(dy, dx) / (Math.PI / 4));
  const dirs: Dir[] = [DIR.left, DIR.upLeft, DIR.up, DIR.upRight, DIR.right, DIR.downRight, DIR.down, DIR.downLeft, DIR.left];
  return dirs[sector + 4]!;
}

export class Actors {
  config: ViewConfig = DEFAULT_CONFIG;
  hover?: string;
  /** Set by the lab from the clock: nocturnal species stay up, the others yawn. */
  night = false;
  /** Agent picked in the panel or by a click: its ring, team names and links stay on. */
  selected?: string;
  /** Each species and shiny state a Pokémon shows, once per actor, for the Pokédex. */
  onSeen?: (agent: AgentView, species: Species, shiny: boolean) => void;
  /** Opacity of the Pokémon, lowered while the layout is edited. */
  dim = 1;
  private scene: Scene;
  private readonly bank: SpriteBank;
  private readonly roster: Species[];
  private grid: Grid;
  private readonly actors = new Map<string, Actor>();
  /** Agents whose actor already left; they stay in snapshots for a little while. */
  private readonly retired = new Set<string>();
  private readonly taken = new Map<string, string>();
  private sparks: Spark[] = [];
  private first = true;
  private readonly scratch = makeCanvas(192, 192);

  constructor(scene: Scene, bank: SpriteBank, roster: Species[]) {
    this.scene = scene;
    this.bank = bank;
    this.roster = roster;
    this.grid = { cols: COLS, rows: ROWS, solid: scene.solid };
  }

  /**
   * Moves the Pokémon into a rebuilt lab. Those left inside furniture step out to the nearest free tile; those
   * headed for a piece that moved or went away, or for a spot now out of reach, pick a new one.
   */
  setScene(scene: Scene): void {
    this.scene = scene;
    this.grid = { cols: COLS, rows: ROWS, solid: scene.solid };
    this.taken.clear();
    for (const actor of this.actors.values()) {
      const [c, r] = this.tileOf(actor.x, actor.y);
      const out = free(this.grid, c, r) ? undefined : nearestFree(this.grid, c, r);
      if (out) [actor.x, actor.y] = [out[0] * TILE + 8, out[1] * TILE + 8];
      if (actor.leaving) continue;
      const goal = actor.goal;
      const was = goal?.piece;
      const piece = was && scene.pieces.find((p) => p.name === was.name && p.x === was.x && p.y === was.y && p.mirror === was.mirror);
      if (goal && (!was || piece) && this.walkable(goal.x, goal.y)) {
        actor.goal = { ...goal, piece };
        if (goal.key) this.taken.set(goal.key, actor.id);
        actor.path = this.route(actor, goal);
      } else {
        // step() sends it somewhere new
        actor.goal = undefined;
        actor.activity = undefined;
        actor.path = [];
      }
    }
  }

  update(agents: readonly AgentView[], now: number): void {
    const seen = new Set<string>();
    for (const agent of [...agents].sort((a, b) => a.depth - b.depth)) {
      seen.add(agent.id);
      if (this.retired.has(agent.id)) continue;
      if (agent.activity === 'done' && !this.actors.has(agent.id)) {
        this.retired.add(agent.id);
        continue;
      }
      const actor = this.actors.get(agent.id) ?? this.spawn(agent, now);
      actor.agent = agent;
      if (agent.kind === 'orchestrator') actor.crew = runningTeam(agents, agent.sessionId);
      if ((agent.bgAt ?? 0) > actor.bgSeen) {
        actor.bgSeen = agent.bgAt!;
        this.visitBasement(actor, now);
      }
      this.grow(actor, now);
      if ((agent.lastErrorAt ?? 0) > actor.hurtAt) {
        actor.hurtAt = agent.lastErrorAt!;
        actor.hurtUntil = now + HURT_MS;
        const hurt = this.firstAnim(actor, HURT);
        if (hurt) actor.action = { name: hurt, start: now };
      }
      if (agent.activity === 'done') this.finish(actor, now);
      else this.retarget(actor, now);
    }
    for (const actor of this.actors.values()) if (!seen.has(actor.id) && !actor.leaving) this.leave(actor, now, 'exit');
    for (const id of this.retired) if (!seen.has(id)) this.retired.delete(id);
    this.first = false;
  }

  /** Applies settings and overrides; Pokémon whose species or shiny state changed transform on the spot. */
  configure(config: ViewConfig, now: number): void {
    this.config = config;
    for (const actor of this.actors.values()) {
      if (actor.leaving) continue;
      // a settings change wins over an evolution under way; the next update starts it again if it still applies
      actor.evolution = undefined;
      const parent = actor.agent.parentId ? this.actors.get(actor.agent.parentId) : undefined;
      if (parent) actor.parentSpecies = parent.species;
      const [species, shiny] = this.choose(actor.agent, actor.parentSpecies);
      if (species === actor.species && shiny === actor.shiny) continue;
      actor.species = species;
      actor.shiny = shiny;
      actor.flashAt = now;
      this.burst(actor.x, actor.y - 10, 12, [C.white, C.y4, C.b4], now);
    }
  }

  /** Species, shiny state, sprites and level of an agent's Pokémon, for the panel. */
  info(id: string): { species: Species; shiny: boolean; set: SpriteSet; nickname?: string; level?: number; stopped?: boolean } | undefined {
    const actor = this.actors.get(id);
    const level = this.config.evolution ? actor?.agent.level : undefined;
    const own = this.config.overrides[id];
    return actor && { species: actor.species, shiny: actor.shiny, set: this.setOf(actor), nickname: own?.nickname, level, stopped: own?.stopAt !== undefined };
  }

  /** The color of an agent's team, once its Pokémon is in the lab. */
  teamOf(id: string): string | undefined {
    return this.actors.get(id)?.team;
  }

  /** Where an agent's Pokémon stands, for the camera. */
  position(id: string): { x: number; y: number } | undefined {
    const look = this.actors.get(id)?.look;
    return look && !look.hidden ? { x: look.x, y: look.y - 10 } : undefined;
  }

  speciesName(s: Species): string {
    return this.config.language === 'fr' ? s.fr : this.config.language === 'es' ? s.es : s.name;
  }

  /** Workstations with an agent at work. */
  busy(): Set<Piece> {
    const out = new Set<Piece>();
    for (const a of this.actors.values()) if (!a.leaving && !a.path.length && a.goal?.piece) out.add(a.goal.piece);
    return out;
  }

  step(now: number, dt: number): void {
    for (const actor of this.actors.values()) {
      if (actor.leaving) {
        const { start, kind } = actor.leaving;
        const end = start + (kind === 'exit' ? FADE_MS : CHEER_MS + (kind === 'recall' ? RECALL_MS : FADE_MS));
        if (now >= end) {
          const parent = actor.agent.parentId ? this.actors.get(actor.agent.parentId) : undefined;
          if (kind === 'recall' && parent) parent.flashAt = now;
          this.release(actor);
          this.actors.delete(actor.id);
        }
        continue;
      }
      if (actor.entry === 'ball' && !actor.popped && now >= actor.born + SPAWN_MS * 0.62) {
        actor.popped = true;
        this.burst(actor.x, actor.y - 10, 14, [C.white, C.y4, C.r4], now);
      }
      const evo = actor.evolution;
      if (evo && now >= evo.start + EVOLVE_MS / 2 && (actor.species !== evo.species || actor.shiny !== evo.shiny)) {
        actor.species = evo.species;
        actor.shiny = evo.shiny;
        this.burst(actor.x, actor.y - 12, 18, [C.white, C.b4, C.y4], now);
      }
      if (evo && now >= evo.start + EVOLVE_MS) actor.evolution = undefined;
      this.boostStep(actor, now);
      // one place catches every change: spawn, evolution, settings and picks in the lab
      const shown = `${actor.species.id}:${actor.shiny}`;
      if (actor.shown !== shown) {
        actor.shown = shown;
        this.onSeen?.(actor.agent, actor.species, actor.shiny);
      }
      if (actor.entry !== 'instant' && now < actor.born + SPAWN_MS) continue;
      const visit = actor.visit;
      if (visit && visit.at === undefined && !actor.path.length) visit.at = now;
      if (visit && (visit.at !== undefined ? now > visit.at + VISIT_MS : now > visit.since + VISIT_GIVE_UP_MS)) {
        // back up: off to whatever the agent does now
        actor.visit = undefined;
        actor.activity = undefined;
      }
      // nightfall and daybreak move nocturnal species between the cushions and the lounge
      this.retarget(actor, now);
      this.move(actor, dt, now);
      if (actor.thinkAt !== undefined && now > actor.thinkAt && !actor.visit) {
        actor.thinkAt = undefined;
        const spot = this.stationSpot(actor, 'thinking');
        if (spot && spot !== actor.goal) this.go(actor, spot, now);
      }
      if (!actor.path.length) this.behave(actor, now);
      const working = !actor.path.length && actor.goal?.piece?.activity === this.doing(actor) && WORKING.has(this.doing(actor));
      if (working && !this.config.reducedMotion) this.emit(actor, now, dt);
    }
    this.sparks = this.sparks.filter((s) => now - s.born < s.life);
    for (const s of this.sparks) {
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.vy += (s.g ?? 30) * dt;
    }
    for (const actor of this.actors.values()) actor.look = this.lookOf(actor, now);
  }

  /** Actors in drawing order, back to front. */
  sorted(): Actor[] {
    return [...this.actors.values()].filter((a) => !a.look.hidden).sort((a, b) => a.look.y - b.look.y);
  }

  actorAt(x: number, y: number): Actor | undefined {
    let best: Actor | undefined;
    for (const a of this.actors.values()) {
      const { look } = a;
      if (look.hidden || Math.abs(x - look.x) > 10 || y > look.y + 3 || y < look.y - this.setOf(a).headroom) continue;
      if (!best || look.y > best.look.y) best = a;
    }
    return best;
  }

  drawShadows(p: Pix, now: number): void {
    for (const a of this.actors.values()) {
      if (a.look.hidden || a.look.alpha < 0.2) continue;
      const set = this.setOf(a);
      const [rx, ry] = SHADOW[set.state === 'ready' ? set.shadow : 0]!;
      p.ellipse(Math.round(a.look.x), Math.round(a.look.y), rx, ry, `rgba(10, 8, 24, ${(0.3 * a.look.alpha * this.dim).toFixed(2)})`);
      if (a.id === this.selected) this.drawRing(p, a, rx + 4, ry + 2, now);
    }
  }

  drawActor(p: Pix, actor: Actor, now: number): void {
    const set = this.setOf(actor);
    const { look } = actor;
    if (set.state !== 'ready') {
      this.drawBall(p, look.x, look.y - 4, now, true);
      return;
    }
    const pose = this.pose(actor, set, now);
    if (!pose) return;
    const { anim, img } = pose.sheet;
    const fw = anim.frameWidth;
    const fh = anim.frameHeight;
    const frame = frameAt(anim.durations, pose.ms, pose.loop);
    const rows = Math.max(1, Math.floor(img.height / fh));
    const sx = frame * fw;
    const sy = (rows >= 8 ? actor.dir : 0) * fh;
    const dx = Math.round(look.x - fw / 2);
    const dy = Math.round(look.y - fh / 2 - 4);
    const ctx = p.ctx;
    this.drawAura(p, actor, now);
    ctx.globalAlpha = look.alpha * this.dim;
    if (look.white > 0.01) {
      const [canvas, g] = this.scratch;
      if (canvas.width < fw || canvas.height < fh) [canvas.width, canvas.height] = [Math.max(fw, canvas.width), Math.max(fh, canvas.height)];
      g.clearRect(0, 0, fw, fh);
      g.drawImage(img, sx, sy, fw, fh, 0, 0, fw, fh);
      g.globalCompositeOperation = 'source-atop';
      g.globalAlpha = look.white;
      g.fillStyle = look.tint;
      g.fillRect(0, 0, fw, fh);
      g.globalAlpha = 1;
      g.globalCompositeOperation = 'source-over';
      ctx.drawImage(canvas, 0, 0, fw, fh, dx, dy, fw, fh);
    } else ctx.drawImage(img, sx, sy, fw, fh, dx, dy, fw, fh);
    ctx.globalAlpha = 1;
  }

  /** Effects, team links, bubbles, name tags and the hover card, drawn above the lighting. */
  drawOverlay(p: Pix, now: number): void {
    for (const a of this.actors.values()) {
      this.drawEffects(p, a, now);
      this.drawCrystal(p, a, now);
    }
    for (const s of this.sparks) {
      const k = (now - s.born) / s.life;
      p.px(Math.round(s.x), Math.round(s.y), s.color);
      if (k < 0.4) {
        p.px(Math.round(s.x) - 1, Math.round(s.y), s.color);
        p.px(Math.round(s.x) + 1, Math.round(s.y), s.color);
      }
    }
    const hovered = this.hover ? this.actors.get(this.hover) : undefined;
    const focus = hovered ?? (this.selected ? this.actors.get(this.selected) : undefined);
    if (focus && this.config.links) this.drawLinks(p, focus);
    const placed: [number, number, number, number][] = [];
    for (const a of this.sorted()) {
      if (a.look.alpha < 0.5) continue;
      const icon = this.config.bubbles ? this.iconOf(a, now) : undefined;
      const head = this.setOf(a).headroom;
      const bob = this.config.reducedMotion ? 0 : Math.round(Math.sin(now / 320 + a.born));
      if (icon) drawBubble(p, Math.round(a.look.x) - 6, Math.round(a.look.y) - head - 15 + bob, icon, now);
      // held up beside the bubble, or alone above the head on the way to work
      const item = this.config.bubbles ? this.held(a) : undefined;
      if (item) drawIcon(p, Math.round(a.look.x) + (icon ? 8 : -3), Math.round(a.look.y) - head - (icon ? 9 : 10) + bob, item);
      // the focused team always shows its names; otherwise only orchestrators do, so a busy floor stays readable
      const named = a.agent.sessionId === focus?.agent.sessionId || (a.agent.kind === 'orchestrator' && this.config.names);
      if (!named) continue;
      const tag = label(clip(this.config.overrides[a.id]?.nickname ?? a.agent.title, a.agent.kind === 'orchestrator' ? 24 : 18), a.team);
      const lv = this.config.evolution ? label(tr('Lv{level}', { level: a.agent.level }), C.pa3) : undefined;
      const w = tag.width + (lv ? lv.width + 2 : 0);
      const x = Math.round(Math.min(W - w - 1, Math.max(1, a.look.x - w / 2)));
      let y = Math.round(a.look.y) + 3;
      // ponytail: greedy downward nudge, enough for a handful of tags
      while (placed.some(([tx, ty, tw, th]) => x < tx + tw && tx < x + w && y < ty + th && ty < y + tag.height)) y += tag.height;
      placed.push([x, y, w, tag.height]);
      p.ctx.drawImage(tag, x, y);
      if (lv) p.ctx.drawImage(lv, x + tag.width + 2, y);
    }
    if (hovered) this.drawCard(p, hovered);
  }

  // ------------------------------------------------------------ lifecycle

  private spawn(agent: AgentView, now: number): Actor {
    const parent = agent.parentId ? this.actors.get(agent.parentId) : undefined;
    const [species, shiny] = this.choose(agent, parent?.species);
    const entry = this.first ? 'instant' : parent ? (this.config.reducedMotion ? 'none' : this.config.spawnEffect) : 'door';
    const from = parent ? { x: parent.x, y: parent.y } : { x: DOOR.x, y: DOOR.y };
    let at = from;
    if (parent && entry === 'split') at = this.walkable(from.x + (from.x < W / 2 ? 14 : -14), from.y + 4) ?? from;
    if (parent && entry === 'ball') at = this.walkable(from.x + (from.x < W / 2 ? 22 : -22), from.y + 8) ?? from;
    const actor: Actor = {
      id: agent.id,
      agent,
      species,
      shiny,
      parentSpecies: parent?.species,
      team: parent?.team ?? TEAM[hash(agent.sessionId) % TEAM.length]!,
      x: at.x,
      y: at.y,
      dir: DIR.down,
      path: [],
      nextAction: now + 2000,
      wanderAt: now + 3000,
      born: now,
      entry,
      from,
      hurtAt: agent.lastErrorAt ?? 0,
      hurtUntil: 0,
      bgSeen: agent.bgAt ?? 0,
      crew: 0,
      look: { x: at.x, y: at.y, alpha: 0, white: 0, tint: C.white, hidden: true },
    };
    if (parent && (entry === 'split' || entry === 'ball')) parent.flashAt = now;
    this.actors.set(agent.id, actor);
    return actor;
  }

  /** Override first, then the species set for the agent type, then the Pokémon of new sessions, then the automatic pick among the allowed generations and types, grown to the agent's level. */
  private choose(agent: AgentView, parent?: Species): [Species, boolean] {
    const seed = hash(agent.id);
    const usable = (s?: Species) => (s?.sprite ? s : undefined);
    const own = this.config.overrides[agent.id];
    const picked = own?.species === undefined ? undefined : findSpecies(this.roster, own.species);
    const typed = this.config.typeSpecies[agent.kind === 'orchestrator' ? 'orchestrator' : (agent.agentType ?? '')];
    const fallback = agent.kind === 'orchestrator' ? this.config.defaultPokemon : undefined;
    const fixed = fallback && usable(findSpecies(this.roster, fallback.species));
    const evolve = this.config.evolution;
    const pool = ofTypes(ofGenerations(this.roster, this.config.generations), this.config.types);
    const auto = pickSpecies(pool, seed, parent, this.config.speciesMode, evolve, agent.depth >= 2);
    const level = Math.min(agent.level, own?.stopAt ?? Infinity);
    // a pick evolves like any Pokémon, from its stage; a regional form stays as picked, as the next stage may not have it
    const grown = (s: Species | undefined, form?: string, after = 0) =>
      s && (form || !evolve ? withForm(s, form) : evolveTo(this.roster, s, level, seed >>> 12, after));
    const species =
      usable(grown(picked, own?.form, own?.pickedAt)) ??
      usable(grown(typed === undefined ? undefined : findSpecies(this.roster, typed))) ??
      usable(grown(fixed, fallback?.form)) ??
      (auto && evolve ? evolveTo(pool, auto, level, seed >>> 12) : auto) ??
      this.roster[0]!;
    const rate = this.config.shinyRate;
    const chosen = fixed && typed === undefined && own?.species === undefined ? fallback?.shiny : undefined;
    const shiny = own?.shiny ?? chosen ?? (rate > 0 && (seed >>> 9) % rate === 0);
    return [species, shiny && species.shiny];
  }

  /** A level up that reaches a new stage starts the evolution; the species swaps halfway through it in step(). */
  private grow(actor: Actor, now: number): void {
    if (actor.evolution || actor.leaving) return;
    const parent = actor.agent.parentId ? this.actors.get(actor.agent.parentId) : undefined;
    if (parent) actor.parentSpecies = parent.species;
    const [species, shiny] = this.choose(actor.agent, actor.parentSpecies);
    if (species === actor.species && shiny === actor.shiny) return;
    if (this.config.reducedMotion) {
      actor.species = species;
      actor.shiny = shiny;
      actor.flashAt = now;
    } else actor.evolution = { start: now, species, shiny };
  }

  /** What the Pokémon does: its agent's activity, except that an agent seemingly waiting for an approval goes to the
   * help desk, and nocturnal species stay up at night when their agent sleeps. */
  private doing(actor: Actor): Activity {
    if (actor.agent.maybeWaiting) return 'waiting';
    const activity = actor.agent.activity;
    return activity === 'sleeping' && this.night && nocturnal(actor.species) ? 'idle' : activity;
  }

  private retarget(actor: Actor, now: number): void {
    if (actor.visit) return;
    const activity = this.doing(actor);
    if (activity === actor.activity) return;
    actor.activity = activity;
    actor.thinkAt = activity === 'thinking' ? now + THINK_MS : undefined;
    const placing = actor.entry === 'instant' && now === actor.born;
    // a pause between two tools is spent on the spot, step() moves a long think to the meditation corner
    if (activity === 'thinking' && !placing) return;
    const spot = activity === 'idle' ? this.wanderSpot() : (this.stationSpot(actor, activity) ?? this.wanderSpot());
    this.go(actor, spot, now);
    if (placing) {
      actor.x = spot.x;
      actor.y = spot.y;
      actor.path = [];
      actor.dir = spot.face;
    }
  }

  /** Sends the Pokémon down the hatch for a moment, when the lab has one in reach. */
  private visitBasement(actor: Actor, now: number): void {
    if (actor.leaving || actor.agent.activity === 'done') return;
    const usable = (s: Point) => this.scene.inReach(s.x, s.y);
    const piece = this.scene.pieces.find((p) => p.hatch && p.slots.some(usable));
    const slot = piece?.slots.find(usable);
    if (!piece || !slot) return;
    actor.visit = { since: now };
    actor.thinkAt = undefined;
    this.go(actor, { ...slot, piece }, now);
  }

  private finish(actor: Actor, now: number): void {
    const parent = actor.agent.parentId ? this.actors.get(actor.agent.parentId) : undefined;
    this.leave(actor, now, parent && !parent.leaving && !this.config.reducedMotion ? 'recall' : 'done');
    const cheer = this.firstAnim(actor, CHEER);
    if (cheer) actor.action = { name: cheer, start: now };
  }

  private leave(actor: Actor, now: number, kind: 'recall' | 'done' | 'exit'): void {
    actor.leaving = { start: now, kind };
    actor.path = [];
    this.release(actor);
    this.retired.add(actor.id);
    if (kind === 'exit') this.burst(actor.x, actor.y - 10, 10, [C.white, C.y4], now);
  }

  // ------------------------------------------------------------ movement

  private go(actor: Actor, spot: Spot, now: number): void {
    if (spot.key) {
      this.release(actor);
      this.taken.set(spot.key, actor.id);
    } else if (actor.goal?.key !== spot.key) this.release(actor);
    actor.goal = spot;
    actor.path = this.route(actor, spot);
    actor.action = undefined;
    actor.nextAction = now + 1200 + Math.random() * 2500;
    actor.wanderAt = now + 5000 + Math.random() * 8000;
  }

  private release(actor: Actor): void {
    const key = actor.goal?.key;
    if (key && this.taken.get(key) === actor.id) this.taken.delete(key);
  }

  private move(actor: Actor, dt: number, now: number): void {
    const next = actor.path[0];
    if (!next) return;
    const dx = next.x - actor.x;
    const dy = next.y - actor.y;
    const d = Math.hypot(dx, dy);
    const step = SPEED * dt;
    actor.dir = dirOf(dx, dy, actor.dir);
    if (d > step) {
      actor.x += (dx / d) * step;
      actor.y += (dy / d) * step;
      return;
    }
    actor.x = next.x;
    actor.y = next.y;
    actor.path.shift();
    if (!actor.path.length && actor.goal) {
      actor.dir = actor.goal.face;
      actor.nextAction = now + 600 + Math.random() * 1500;
    }
  }

  private behave(actor: Actor, now: number): void {
    const activity = this.doing(actor);
    if (activity === 'idle' && !this.config.reducedMotion && now > actor.wanderAt) {
      this.go(actor, this.wanderSpot(), now);
      return;
    }
    if (actor.action && now - actor.action.start > this.lengthOf(actor, actor.action.name)) actor.action = undefined;
    if (activity === 'sleeping' || actor.action || now < actor.nextAction) return;
    const name = this.firstAnim(actor, (activity === 'idle' && this.night && !nocturnal(actor.species) ? YAWN : ACTION[activity]) ?? []);
    if (name) actor.action = { name, start: now };
    actor.nextAction = now + (activity === 'waiting' ? 900 : 2400) + Math.random() * 3500;
  }

  private tileOf(x: number, y: number): Tile {
    return [Math.min(COLS - 1, Math.max(0, Math.floor(x / TILE))), Math.min(ROWS - 1, Math.max(0, Math.floor(y / TILE)))];
  }

  private walkable(x: number, y: number): Point | undefined {
    const [c, r] = this.tileOf(x, y);
    return x > 4 && x < W - 4 && y < H - 4 && free(this.grid, c, r) && this.scene.inReach(x, y) ? { x, y } : undefined;
  }

  private route(from: Point, to: Point): Point[] {
    const [sc, sr] = this.tileOf(from.x, from.y);
    const start = free(this.grid, sc, sr) ? ([sc, sr] as Tile) : nearestFree(this.grid, sc, sr);
    const [gc, gr] = this.tileOf(to.x, to.y);
    const goal = free(this.grid, gc, gr) ? ([gc, gr] as Tile) : nearestFree(this.grid, gc, gr);
    const tiles = start && goal ? findPath(this.grid, start, goal) : undefined;
    if (!tiles) return [{ x: to.x, y: to.y }];
    const points = [from, ...tiles.slice(0, -1).map(([c, r]) => ({ x: c * TILE + 8, y: r * TILE + 8 })), { x: to.x, y: to.y }];
    // keep only the turns
    return points.filter((pt, i) => {
      if (i === 0) return false;
      const a = points[i - 1]!;
      const b = points[i + 1];
      return !b || Math.sign(pt.x - a.x) !== Math.sign(b.x - pt.x) || Math.sign(pt.y - a.y) !== Math.sign(b.y - pt.y);
    });
  }

  private stationSpot(actor: Actor, activity: Activity): Spot | undefined {
    // workstations out of reach of the door are left alone
    const usable = (s: Point) => this.scene.inReach(s.x, s.y);
    const pieces = this.scene.pieces.filter((p) => p.activity === activity && p.slots.some(usable));
    if (!pieces.length) return undefined;
    if (actor.goal?.piece?.activity === activity) return actor.goal;
    const slots = pieces.flatMap((piece) => piece.slots.filter(usable).map((slot) => ({ ...slot, key: `${activity}:${slot.x}:${slot.y}`, piece })));
    const open = slots.filter((s) => !this.taken.has(s.key));
    // among the free slots, the one closest to the furniture the Pokémon's type likes
    const near = actor.species.types.map((t) => TYPE_FX[t]?.near).find(Boolean);
    const likes = near ? this.scene.pieces.filter((p) => p.name === near).map((p) => ({ x: p.x + p.w / 2, y: p.y + p.h / 2 })) : [];
    const gap = (s: Point) => Math.min(...likes.map((l) => (s.x - l.x) ** 2 + (s.y - l.y) ** 2));
    if (open.length) return likes.length ? open.reduce((best, s) => (gap(s) < gap(best) ? s : best)) : open[0];
    for (const piece of pieces) {
      for (const slot of piece.slots) {
        for (const [ox, oy] of OVERFLOW) {
          const spot = this.walkable(slot.x + ox, slot.y + oy);
          const key = `${activity}:${slot.x + ox}:${slot.y + oy}`;
          if (!spot || this.taken.has(key)) continue;
          return { ...spot, key, piece, face: dirOf(piece.x + piece.w / 2 - spot.x, piece.y + piece.h / 2 - spot.y, DIR.up) };
        }
      }
    }
    // every spot taken: share the first one
    return { ...slots[0]!, key: undefined };
  }

  private wanderSpot(): Spot {
    const lounges = this.scene.pieces.filter((p) => p.activity === 'idle' && p.slots.some((s) => this.scene.inReach(s.x, s.y)));
    const lounge = lounges[Math.floor(Math.random() * lounges.length)];
    for (let i = 0; lounge && i < 12; i++) {
      const spot = this.walkable(lounge.x + 8 + Math.random() * (lounge.w - 16), lounge.y + 12 + Math.random() * (lounge.h - 18));
      if (spot) return { ...spot, face: [DIR.down, DIR.downLeft, DIR.downRight, DIR.left, DIR.right][i % 5]! };
    }
    return { x: 64, y: 200, face: DIR.down };
  }

  // ------------------------------------------------------------ animation

  private setOf(actor: Actor): SpriteSet {
    if (actor.shiny) {
      const shiny = this.bank.get(spriteKey(actor.species, true));
      if (shiny.state !== 'failed') return shiny;
    }
    return this.bank.get(spriteKey(actor.species, false));
  }

  private firstAnim(actor: Actor, chain: readonly string[]): string | undefined {
    const set = this.setOf(actor);
    return set.state === 'ready' ? chain.find((n) => set.sheets.has(n)) : undefined;
  }

  private lengthOf(actor: Actor, name: string): number {
    const sheet = this.setOf(actor).sheets.get(name);
    return sheet ? animMs(sheet.anim.durations) : 0;
  }

  private pose(actor: Actor, set: SpriteSet, now: number): { sheet: Sheet; ms: number; loop: boolean } | undefined {
    const get = (names: readonly string[]) => names.map((n) => set.sheets.get(n)).find(Boolean);
    const moving = actor.path.length > 0 && !actor.leaving && (actor.entry === 'instant' || now >= actor.born + SPAWN_MS);
    if (moving) {
      const walk = get(['Walk', 'Idle']);
      return walk && { sheet: walk, ms: now, loop: true };
    }
    if (actor.action) {
      const sheet = set.sheets.get(actor.action.name);
      if (sheet && now - actor.action.start < animMs(sheet.anim.durations)) return { sheet, ms: now - actor.action.start, loop: false };
    }
    if (this.doing(actor) === 'sleeping' && !actor.leaving) {
      const sleep = get(SLEEP);
      if (sleep) return { sheet: sleep, ms: now, loop: true };
    }
    const idle = get(['Idle', 'Walk']);
    return idle && { sheet: idle, ms: now + actor.born, loop: true };
  }

  private lookOf(actor: Actor, now: number): Look {
    const look: Look = { x: actor.x, y: actor.y, alpha: 1, white: 0, tint: C.white, hidden: false };
    const age = now - actor.born;
    if (actor.entry !== 'instant' && actor.entry !== 'none' && age < SPAWN_MS) {
      const k = age / SPAWN_MS;
      if (actor.entry === 'door') look.alpha = k;
      if (actor.entry === 'split') {
        const e = 1 - (1 - k) ** 3;
        look.x = lerp(actor.from.x, actor.x, e);
        look.y = lerp(actor.from.y, actor.y, e);
        look.white = 1 - k * k;
      }
      if (actor.entry === 'ball') {
        look.hidden = k < 0.62;
        look.white = 1 - (k - 0.62) / 0.38;
      }
    }
    if (actor.leaving) {
      const { start, kind } = actor.leaving;
      const t = now - start - (kind === 'exit' ? 0 : CHEER_MS);
      if (t > 0) {
        const k = Math.min(1, t / (kind === 'recall' ? RECALL_MS : FADE_MS));
        look.alpha = 1 - k;
        look.white = Math.min(1, k * 2.5);
        look.tint = kind === 'recall' ? C.r4 : C.white;
      }
    }
    const visit = actor.visit;
    if (visit?.at !== undefined && !this.config.reducedMotion) {
      // sinks into the hatch, stays below a while, climbs back out
      const k = (now - visit.at) / VISIT_MS;
      const d = Math.min(1, k < 0.25 ? k / 0.25 : (1 - k) / 0.25);
      look.y += Math.round(d * 8);
      look.alpha = Math.min(look.alpha, 1 - d);
      look.hidden ||= d >= 1;
    }
    if (actor.flashAt !== undefined && now - actor.flashAt < 320) look.white = Math.max(look.white, 1 - (now - actor.flashAt) / 320);
    if (actor.evolution && !actor.leaving) {
      // three and a half pulses, quicker and quicker, end fully white when the species swaps
      const k = Math.min(1, (now - actor.evolution.start) / EVOLVE_MS);
      look.white = Math.max(look.white, k < 0.5 ? (1 - Math.cos(7 * Math.PI * (k * 2) ** 2)) / 2 : 1 - ((k - 0.5) * 2) ** 2);
    }
    return look;
  }

  /** The item for the tool at work, kept while the Pokémon thinks over its result. */
  private held(actor: Actor): Item | undefined {
    if (actor.leaving || !WORKING.has(this.doing(actor))) return undefined;
    const last = actor.agent.tool ? actor.agent : actor.agent.history.at(-1);
    return last?.tool ? itemOf(last.tool, last.detail ?? '') : undefined;
  }

  private iconOf(actor: Actor, now: number): IconName | undefined {
    if (actor.leaving) return actor.leaving.kind === 'exit' ? undefined : 'check';
    if (now < actor.hurtUntil) return 'cross';
    if (actor.visit && !actor.path.length) return 'terminal';
    if (actor.agent.maybeWaiting) return 'maybe';
    if (actor.path.length && this.doing(actor) !== 'waiting') return undefined;
    return BUBBLE[this.doing(actor)];
  }

  // ------------------------------------------------------------ effects

  private burst(x: number, y: number, n: number, colors: readonly string[], now: number): void {
    if (this.config.reducedMotion) return;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + Math.random() * 0.4;
      const v = 18 + Math.random() * 26;
      this.sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 10, born: now, life: 450 + Math.random() * 350, color: colors[i % colors.length]! });
    }
  }

  /** Starts or ends the mega boost from the team size; starting it bursts crystal shards. */
  private boostStep(actor: Actor, now: number): void {
    const next = nextBoost(actor.boost, actor.crew, now);
    if (next && !actor.boost) {
      this.shards(actor, now);
    }
    if (!next && actor.boost) actor.boostEnd = now;
    actor.boost = next;
  }

  /** The type color of a Pokémon, for its aura and shards. */
  private typeColor(actor: Actor): string {
    return TYPE_FX[actor.species.types[0] ?? '']?.colors[0] ?? C.y3;
  }

  /** Pixel shards along a faceted crystal outline around the Pokémon, flying outward so the shape grows and scatters. */
  private shards(actor: Actor, now: number): void {
    if (this.config.reducedMotion) return;
    const colors = [C.white, this.typeColor(actor), C.y4];
    const cy = actor.y - this.setOf(actor).headroom / 2 - 2;
    for (let i = 0; i < CRYSTAL.length; i++) {
      const [ax, ay] = CRYSTAL[i]!;
      const [bx, by] = CRYSTAL[(i + 1) % CRYSTAL.length]!;
      for (let j = 0; j < 5; j++) {
        const k = j / 5;
        const [ux, uy] = [lerp(ax, bx, k), lerp(ay, by, k)];
        this.sparks.push({ x: actor.x + ux * 9, y: cy + uy * 13, vx: ux * 34, vy: uy * 34, g: 0, born: now, life: 650, color: colors[(i + j) % colors.length]! });
      }
    }
  }

  /** A glow behind a boosted Pokémon in its type color: a pulsing fill and a turning dotted rim; still and faint with reduced motion. */
  private drawAura(p: Pix, actor: Actor, now: number): void {
    const fade = actor.boost ? 1 : actor.boostEnd === undefined ? 0 : 1 - (now - actor.boostEnd) / AURA_FADE_MS;
    if (fade <= 0 || actor.leaving) return;
    const still = this.config.reducedMotion;
    const pulse = still ? 0 : (1 + Math.sin((now / AURA_PULSE_MS) * Math.PI * 2)) / 2;
    const head = this.setOf(actor).headroom;
    const cx = Math.round(actor.look.x);
    const cy = Math.round(actor.look.y - head / 2 - 2);
    const rx = 10 + Math.round(pulse * 2);
    const ry = Math.round(head / 2) + 5 + Math.round(pulse * 2);
    const color = this.typeColor(actor);
    const a = actor.look.alpha * this.dim * fade;
    const ctx = p.ctx;
    ctx.globalAlpha = a * (still ? 0.15 : 0.18 + pulse * 0.14);
    p.ellipse(cx, cy, rx, ry, color);
    ctx.globalAlpha = a * (still ? 0.4 : 0.8);
    const n = Math.round((rx + ry) * 3);
    const phase = still ? 0 : Math.floor(now / 80);
    for (let i = 0; i < n; i++) {
      if ((i + phase) % 4 === 0) continue;
      const t = (i / n) * Math.PI * 2;
      p.px(Math.round(cx + Math.cos(t) * (rx + 1)), Math.round(cy + Math.sin(t) * (ry + 1)), i % 3 ? color : C.white);
    }
    ctx.globalAlpha = 1;
  }

  /** Planning, or a think that has run long, encases the Pokémon in a crystal. */
  private crystalOn(actor: Actor): boolean {
    const { look, agent } = actor;
    if (actor.leaving || actor.visit || look.hidden || look.alpha < 0.2) return false;
    if (this.setOf(actor).state !== 'ready') return false;
    return showsCrystal(this.doing(actor), agent.activityMs.thinking ?? 0);
  }

  /** Original pixel art: a translucent faceted crystal around an agent that is planning or deep in thought. */
  private drawCrystal(p: Pix, actor: Actor, now: number): void {
    if (!this.crystalOn(actor)) return;
    const still = this.config.reducedMotion;
    const pulse = still ? 0 : (1 + Math.sin(now / 500)) / 2;
    const head = this.setOf(actor).headroom;
    const cx = Math.round(actor.look.x);
    const cy = Math.round(actor.look.y - head / 2 - 2);
    const rx = 9 + Math.round(pulse);
    const ry = Math.round(head / 2) + 3 + Math.round(pulse);
    const points = CRYSTAL.map(([ux, uy]) => [cx + Math.round(ux * rx), cy + Math.round(uy * ry)] as const);
    const ys = points.map((pt) => pt[1]);
    const top = Math.min(...ys);
    const a = actor.look.alpha * this.dim;
    const ctx = p.ctx;
    // one horizontal run per scanline keeps the gem's edges pixel-crisp while the sprite shows through
    ctx.globalAlpha = a * 0.35;
    for (let y = top; y <= Math.max(...ys); y++) {
      let lo = Infinity;
      let hi = -Infinity;
      for (let i = 0; i < points.length; i++) {
        const [x0, y0] = points[i]!;
        const [x1, y1] = points[(i + 1) % points.length]!;
        if ((y0 <= y && y1 > y) || (y1 <= y && y0 > y)) {
          const x = x0 + ((y - y0) * (x1 - x0)) / (y1 - y0);
          lo = Math.min(lo, x);
          hi = Math.max(hi, x);
        }
      }
      if (lo <= hi) p.h(Math.round(lo), y, Math.round(hi) - Math.round(lo) + 1, y < cy ? C.p1 : C.p0);
    }
    ctx.globalAlpha = a;
    // facet seams: the crown and tip fans, the shoulders and the girdle
    for (const [from, to] of [[0, 4], [0, 2], [3, 4], [3, 2], [5, 1], [4, 2]] as const) {
      const [x0, y0] = points[from]!;
      const [x1, y1] = points[to]!;
      p.line(x0, y0, x1, y1, C.p2);
    }
    for (let i = 0; i < points.length; i++) {
      const [x0, y0] = points[i]!;
      const [x1, y1] = points[(i + 1) % points.length]!;
      p.line(x0, y0, x1, y1, C.p3);
    }
    if (!still && Math.floor(now / 200) % 4 !== 3) {
      p.px(cx, top, C.white);
      p.px(cx - 1, top + 1, C.pk2);
      p.px(cx + 1, top + 1, C.pk2);
    }
    ctx.globalAlpha = 1;
  }

  /** Now and then a particle of the Pokémon's first type, around its body, or at its feet for dust. */
  private emit(actor: Actor, now: number, dt: number): void {
    const style = TYPE_FX[actor.species.types[0] ?? ''];
    if (!style || this.sparks.length >= MAX_SPARKS) return;
    const [spread, vy, g, life] = FX_MOTION[style.fx];
    // short-lived kinds come more often, so each keeps about the same number in the air
    if (Math.random() >= (FX_ALIVE * dt * 1000) / life) return;
    const y = style.fx === 'dust' ? actor.y - 1 : actor.y - 4 - Math.random() * this.setOf(actor).headroom * 0.8;
    const color = style.colors[Math.floor(Math.random() * style.colors.length)]!;
    this.sparks.push({ x: actor.x + (Math.random() - 0.5) * 14, y, vx: (Math.random() - 0.5) * 2 * spread, vy: vy * (0.6 + Math.random() * 0.8), g, born: now, life: life * (0.8 + Math.random() * 0.4), color });
  }

  private drawBall(p: Pix, x: number, y: number, now: number, wobble: boolean): void {
    const shake = wobble && Math.floor(now / 140) % 6 < 2 ? (Math.floor(now / 70) % 2 ? 1 : -1) : 0;
    p.map(Math.round(x) - 3 + shake, Math.round(y) - 3, BALL.rows, BALL.pal);
  }

  private drawEffects(p: Pix, actor: Actor, now: number): void {
    const age = now - actor.born;
    if (actor.entry === 'ball' && age < SPAWN_MS) {
      const k = age / (SPAWN_MS * 0.62);
      if (k < 1) {
        const x = lerp(actor.from.x, actor.x, k);
        const y = lerp(actor.from.y - 14, actor.y - 4, k) - Math.sin(k * Math.PI) * 22;
        this.drawBall(p, x, y, now, false);
      }
    }
    if (actor.leaving?.kind === 'recall') {
      const parent = actor.agent.parentId ? this.actors.get(actor.agent.parentId) : undefined;
      const t = now - actor.leaving.start - CHEER_MS;
      if (parent && t > 0) {
        const k = t / RECALL_MS;
        const [x0, y0, x1, y1] = [parent.look.x, parent.look.y - 10, actor.look.x, actor.look.y - 10];
        const n = Math.max(2, Math.round(Math.hypot(x1 - x0, y1 - y0) / 2));
        for (let i = 0; i <= n; i++) {
          if ((i + Math.floor(now / 40)) % 3 === 0) continue;
          const jitter = Math.round(Math.sin(i * 1.7 + now / 30));
          p.px(Math.round(lerp(x0, x1, i / n)), Math.round(lerp(y0, y1, i / n)) + jitter, i % 2 ? C.r4 : C.white);
        }
        if (k > 0.5) {
          const q = (k - 0.5) * 2;
          const ox = Math.round(lerp(x1, x0, q));
          const oy = Math.round(lerp(y1, y0, q));
          p.rect(ox - 1, oy - 1, 3, 3, C.r4);
          p.px(ox, oy, C.white);
        }
      }
    }
  }

  /** Dashed ring under the selected Pokémon, turning slowly. */
  private drawRing(p: Pix, actor: Actor, rx: number, ry: number, now: number): void {
    const cx = Math.round(actor.look.x);
    const cy = Math.round(actor.look.y);
    const n = Math.round((rx + ry) * 3);
    const phase = this.config.reducedMotion ? 0 : Math.floor(now / 90);
    for (let i = 0; i < n; i++) {
      if ((i + phase) % 6 >= 4) continue;
      const a = (i / n) * Math.PI * 2;
      p.px(Math.round(cx + Math.cos(a) * rx), Math.round(cy + Math.sin(a) * ry), actor.team);
    }
  }

  private drawLinks(p: Pix, actor: Actor): void {
    for (const a of this.actors.values()) {
      if (a.agent.sessionId !== actor.agent.sessionId || !a.agent.parentId) continue;
      const parent = this.actors.get(a.agent.parentId);
      if (!parent) continue;
      const [x0, y0, x1, y1] = [parent.look.x, parent.look.y - 6, a.look.x, a.look.y - 6];
      const n = Math.max(1, Math.round(Math.hypot(x1 - x0, y1 - y0)));
      for (let i = 0; i <= n; i++) if (i % 4 < 2) p.px(Math.round(lerp(x0, x1, i / n)), Math.round(lerp(y0, y1, i / n)), a.team);
    }
  }

  private drawCard(p: Pix, actor: Actor): void {
    const { agent, species } = actor;
    const nickname = this.config.overrides[actor.id]?.nickname;
    const detail = agent.detail ? `: ${clip(agent.detail, 26)}` : '';
    const lv = this.config.evolution ? ` ${tr('Lv{level}', { level: agent.level })}` : '';
    const lines: [string, string][] = [
      [`${this.speciesName(species)}${actor.shiny ? ` (${tr('shiny')})` : ''}${nickname ? ` "${nickname}"` : ''}${lv} · ${agent.kind === 'orchestrator' ? tr('orchestrator') : (agent.agentType ?? tr('sub-agent'))}`, actor.team],
      [clip(agent.title, 34), C.pa3],
      [`${agent.maybeWaiting ? tr('Waiting for approval?') : activityLabel(agent.activity)}${detail}`, C.y4],
    ];
    const tags = lines.map(([text, color]) => label(text, color));
    const w = Math.max(...tags.map((t) => t.width)) + 6;
    const h = tags.length * 9 + 5;
    const x = Math.round(Math.min(W - w - 2, Math.max(2, actor.look.x - w / 2)));
    const top = actor.look.y - this.setOf(actor).headroom - h - 18;
    const y = Math.round(top < 2 ? actor.look.y + 14 : top);
    p.rect(x, y, w, h, C.ink);
    p.rect(x + 1, y + 1, w - 2, h - 2, C.ink2);
    p.h(x + 1, y + 1, w - 2, C.shade);
    tags.forEach((t, i) => p.ctx.drawImage(t, x + 2, y + 2 + i * 9));
  }
}
