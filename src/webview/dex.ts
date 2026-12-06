/** Pokédex: every species of the roster, the ones met in the lab and how often, silhouettes for the others. */
import { type Dex, perGen } from '../core/pokedex.ts';
import { type Species, spriteKey } from '../core/species.ts';
import { el } from './panel.ts';
import { tr, trn } from '../core/i18n.ts';
import { ROMAN } from './picker.ts';
import { drawFrame, type SpriteBank } from './sprites.ts';

const CELL = 64;

export class Pokedex {
  readonly el = el('div', 'picker');
  private readonly roster: readonly Species[];
  private readonly bank: SpriteBank;
  private readonly name: (s: Species) => string;
  private readonly counts = el('div', 'dex-counts');
  private readonly grid = el('ul', 'dex-grid');
  private readonly closer = Object.assign(el('button', 'btn', '×'), { title: tr('Close'), type: 'button' });
  private dex: Dex = {};
  private readonly species = new WeakMap<Element, Species>();
  /** Cells scrolled into view, drawn once their sprite is ready. */
  private readonly pending = new Map<HTMLCanvasElement, Species>();
  // sprites are only requested for the cells in view
  private readonly inView = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        const s = e.isIntersecting ? this.species.get(e.target) : undefined;
        if (!s) continue;
        this.inView.unobserve(e.target);
        this.pending.set(e.target as HTMLCanvasElement, s);
      }
    },
    { root: this.grid },
  );
  private animating = false;

  constructor(roster: readonly Species[], bank: SpriteBank, name: (s: Species) => string) {
    this.roster = roster;
    this.bank = bank;
    this.name = name;
    this.el.hidden = true;
    const box = el('div', 'picker-box');
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-modal', 'true');
    box.setAttribute('aria-label', 'Pokédex');
    const head = el('div', 'picker-head');
    head.append(el('h2', undefined, 'Pokédex'), this.closer);
    box.append(head, this.counts, this.grid);
    this.el.append(box);
    this.el.addEventListener('click', (e) => {
      if (e.target === this.el || e.target === this.closer) this.close();
    });
  }

  open(dex: Dex): void {
    this.el.hidden = false;
    this.update(dex);
    this.closer.focus();
    if (!this.animating) {
      this.animating = true;
      requestAnimationFrame(this.animate);
    }
  }

  update(dex: Dex): void {
    this.dex = dex;
    if (!this.el.hidden) this.render();
  }

  close(): void {
    this.el.hidden = true;
  }

  private render(): void {
    const top = this.grid.scrollTop;
    this.inView.disconnect();
    this.pending.clear();
    this.counts.replaceChildren(
      ...perGen(this.dex, this.roster).map(({ gen, seen, total, undrawn }) => {
        const text = `${tr('Gen {n}', { n: ROMAN[gen - 1] ?? gen })} · ${seen}/${total}`;
        if (!undrawn) return el('span', 'badge', text);
        // the same "?" as the cells of the species not drawn yet
        const hint = tr('{n} not drawn yet', { n: undrawn });
        const badge = Object.assign(el('span', 'badge', `${text} · ${undrawn}?`), { title: hint });
        badge.setAttribute('aria-label', `${text}, ${hint}`);
        return badge;
      }),
    );
    this.grid.replaceChildren(...this.roster.map((s) => this.cell(s)));
    this.grid.scrollTop = top;
  }

  private cell(s: Species): HTMLElement {
    const entry = this.dex[s.id];
    const item = el('li', entry ? 'dex-cell' : s.sprite ? 'dex-cell unseen' : 'dex-cell unseen undrawn');
    // no sprite in the collection yet: a dim "?" tile, and no sprite request
    const canvas = s.sprite ? el('canvas') : el('div', 'dex-q', '?');
    if (canvas instanceof HTMLCanvasElement) {
      canvas.width = CELL;
      canvas.height = CELL;
    }
    item.append(canvas, el('div', 'num', `#${String(s.id).padStart(3, '0')}`), el('div', 'nm', entry ? `${this.name(s)}${entry.shiny ? ' ★' : ''}` : '???'));
    if (entry) {
      item.append(el('div', 'dim', `×${entry.sessions + entry.agents}`));
      item.title = `${this.name(s)}: ${trn(entry.sessions, '{n} session', '{n} sessions')}, ${trn(entry.agents, '{n} sub-agent', '{n} sub-agents')}, ${tr('first met {date}', { date: new Date(entry.first).toLocaleDateString() })}`;
    } else if (!s.sprite) {
      item.title = tr('{name}: no sprite yet', { name: this.name(s) });
      item.setAttribute('aria-label', item.title);
    }
    if (s.sprite) {
      this.species.set(canvas, s);
      this.inView.observe(canvas);
    }
    return item;
  }

  private readonly animate = (): void => {
    if (this.el.hidden) {
      this.animating = false;
      return;
    }
    requestAnimationFrame(this.animate);
    for (const [canvas, s] of this.pending) {
      const set = this.bank.get(spriteKey(s, false));
      if (set.state === 'loading') continue;
      this.pending.delete(canvas);
      const g = canvas.getContext('2d')!;
      if (!drawFrame(g, set, ['Idle', 'Walk'], 0, 0, 8) || this.dex[s.id]) continue;
      g.globalCompositeOperation = 'source-atop';
      g.fillStyle = '#0d0d18';
      g.fillRect(0, 0, CELL, CELL);
      g.globalCompositeOperation = 'source-over';
    }
  };
}
