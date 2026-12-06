/** PMD Sprite Collab `AnimData.xml` parsing and frame timing (pure, shared by host and webview). */

export interface AnimInfo {
  name: string;
  /** Sheet file holding the frames (`<source>-Anim.png`), after resolving `CopyOf`. */
  source: string;
  frameWidth: number;
  frameHeight: number;
  /** Frame durations in ticks of 1/60 s. */
  durations: number[];
  hitFrame?: number;
}

export interface SpriteInfo {
  /** 0 small, 1 medium, 2 large. */
  shadow: number;
  anims: Record<string, AnimInfo>;
}

/** Animations the renderer plays; other sheets are never downloaded. */
export const WANTED_ANIMS = [
  'Idle', 'Walk', 'Sleep', 'EventSleep', 'Laying', 'Nod', 'Shoot', 'Attack', 'Strike', 'Charge',
  'LookUp', 'Shake', 'Pose', 'Hop', 'DeepBreath', 'Hurt', 'Pain', 'Sit',
] as const;

export const TICK_MS = 1000 / 60;
/** Our weekly mirror first, then PMD Sprite Collab itself: same layout, so either serves any file. */
export const SPRITE_SOURCES = [
  'https://raw.githubusercontent.com/LeonardLeroy/poke-agents-sprites/main/sprite/',
  'https://raw.githubusercontent.com/PMDCollab/SpriteCollab/master/sprite/',
] as const;
export const SPRITE_SOURCE = SPRITE_SOURCES[0];

const tag = (block: string, name: string) => block.match(new RegExp(`<${name}>\s*([^<]*?)\s*</${name}>`))?.[1];
const int = (block: string, name: string) => {
  const v = tag(block, name);
  return v === undefined ? undefined : Number.parseInt(v, 10);
};

export function parseAnimData(xml: string): SpriteInfo {
  const raw = new Map<string, { copyOf?: string; fw?: number; fh?: number; durations: number[]; hit?: number }>();
  for (const [, block] of xml.matchAll(/<Anim>([\s\S]*?)<\/Anim>/g)) {
    const name = tag(block!, 'Name');
    if (!name) continue;
    const durations = [...block!.matchAll(/<Duration>\s*(\d+)\s*<\/Duration>/g)].map((m) => Number(m[1]));
    raw.set(name, { copyOf: tag(block!, 'CopyOf'), fw: int(block!, 'FrameWidth'), fh: int(block!, 'FrameHeight'), durations, hit: int(block!, 'HitFrame') });
  }
  const anims: Record<string, AnimInfo> = {};
  for (const name of raw.keys()) {
    let source = name;
    const seen = new Set<string>();
    while (raw.get(source)?.copyOf && !seen.has(source)) {
      seen.add(source);
      source = raw.get(source)!.copyOf!;
    }
    const def = raw.get(source);
    if (!def?.fw || !def.fh || !def.durations.length) continue;
    anims[name] = { name, source, frameWidth: def.fw, frameHeight: def.fh, durations: def.durations, hitFrame: def.hit };
  }
  return { shadow: Math.min(2, Math.max(0, int(xml, 'ShadowSize') ?? 1)), anims };
}

/** The same data restricted to the animations the renderer plays. */
export function pickWanted(info: SpriteInfo): SpriteInfo {
  const anims: Record<string, AnimInfo> = {};
  for (const name of WANTED_ANIMS) if (info.anims[name]) anims[name] = info.anims[name];
  return { shadow: info.shadow, anims };
}

/** Sheet files to fetch for the wanted animations. */
export function sheetNames(info: SpriteInfo): string[] {
  return [...new Set(WANTED_ANIMS.flatMap((n) => (info.anims[n] ? [info.anims[n].source] : [])))];
}

/** Frame index after `ms`; one-shot animations hold their last frame. */
export function frameAt(durations: readonly number[], ms: number, loop: boolean): number {
  const total = durations.reduce((a, d) => a + d, 0) * TICK_MS;
  let t = loop ? ((ms % total) + total) % total : Math.min(ms, total - 0.001);
  for (let i = 0; i < durations.length; i++) {
    t -= durations[i]! * TICK_MS;
    if (t < 0) return i;
  }
  return durations.length - 1;
}

export const animMs = (durations: readonly number[]): number => durations.reduce((a, d) => a + d, 0) * TICK_MS;
