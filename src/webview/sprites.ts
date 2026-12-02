/** Sprite sheets in the webview: requested from the host once per folder, then decoded as images. */
import { type AnimInfo, frameAt, type SpriteInfo } from '../core/animdata.ts';
import type { SpriteMessage } from '../shared/protocol.ts';

export interface Sheet {
  img: HTMLImageElement;
  anim: AnimInfo;
}

export interface SpriteSet {
  key: string;
  state: 'loading' | 'ready' | 'failed';
  shadow: number;
  sheets: Map<string, Sheet>;
  /** Height of the head above the feet, taken from the tight walk frame. */
  headroom: number;
}

export class SpriteBank {
  private readonly sets = new Map<string, SpriteSet>();
  private readonly request: (key: string) => void;

  constructor(request: (key: string) => void) {
    this.request = request;
  }

  get(key: string): SpriteSet {
    let set = this.sets.get(key);
    if (!set) {
      set = { key, state: 'loading', shadow: 1, sheets: new Map(), headroom: 22 };
      this.sets.set(key, set);
      this.request(key);
    }
    return set;
  }

  receive(m: SpriteMessage): void {
    const set = this.sets.get(m.key);
    if (!set || set.state !== 'loading') return;
    if (!m.info || !m.base || m.error) {
      set.state = 'failed';
      return;
    }
    this.load(set, m.info, m.base);
  }

  private load(set: SpriteSet, info: SpriteInfo, base: string): void {
    set.shadow = info.shadow;
    const walk = info.anims.Walk ?? info.anims.Idle;
    if (walk) set.headroom = Math.round(walk.frameHeight / 2 + 2);
    const images = new Map<string, HTMLImageElement>();
    const anims = Object.values(info.anims);
    let pending = 0;
    const settle = () => {
      if (--pending === 0) set.state = set.sheets.size ? 'ready' : 'failed';
    };
    for (const anim of anims) {
      let img = images.get(anim.source);
      if (!img) {
        const image = new Image();
        img = image;
        images.set(anim.source, image);
        pending++;
        image.onload = settle;
        image.onerror = () => {
          for (const a of anims) if (a.source === anim.source) set.sheets.delete(a.name);
          settle();
        };
        image.src = `${base}/${anim.source}-Anim.png`;
      }
      set.sheets.set(anim.name, { img, anim });
    }
    if (!pending) set.state = 'failed';
  }
}

/**
 * Draws the current frame of the first available animation with the feet at `ground` pixels above the
 * bottom center of the canvas. Returns false while the set is still loading.
 */
export function drawFrame(g: CanvasRenderingContext2D, set: SpriteSet, names: readonly string[], ms: number, dir = 0, ground = 6): boolean {
  const sheet = set.state === 'ready' ? names.map((n) => set.sheets.get(n)).find(Boolean) : undefined;
  if (!sheet) return false;
  const { anim, img } = sheet;
  const rows = Math.max(1, Math.floor(img.height / anim.frameHeight));
  const frame = frameAt(anim.durations, ms, true);
  const x = Math.round(g.canvas.width / 2 - anim.frameWidth / 2);
  const y = Math.round(g.canvas.height - ground - anim.frameHeight / 2 - 4);
  g.imageSmoothingEnabled = false;
  g.drawImage(img, frame * anim.frameWidth, (rows >= 8 ? dir : 0) * anim.frameHeight, anim.frameWidth, anim.frameHeight, x, y, anim.frameWidth, anim.frameHeight);
  return true;
}
