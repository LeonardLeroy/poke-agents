/** Sprite sheets in the webview: requested from the host once per folder, then decoded as images. */
import type { AnimInfo, SpriteInfo } from '../core/animdata.ts';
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
