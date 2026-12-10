/** Species picker: search by name or number, generation and type filters, animated preview, shiny toggle, regional form. */
import { matchSpecies, type Species, spriteKey, withForm } from '../core/species.ts';
import { el, typeChips } from './panel.ts';
import { tr } from '../core/i18n.ts';
import { drawFrame, type SpriteBank } from './sprites.ts';

export const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX'];
/** Each preview direction is shown this long. */
const TURN_MS = 900;

export interface PickRequest {
  title: string;
  /** Seen in a form when it carries one. */
  current: Species;
  shiny: boolean;
  /** No species means back to the automatic choice; no form is the usual one. */
  apply(species?: number, shiny?: boolean, form?: string): void;
  /** The picker closed, applied or not. */
  closed?(): void;
}

export class SpeciesPicker {
  readonly el = el('div', 'picker');
  private readonly roster: Species[];
  private readonly bank: SpriteBank;
  private readonly name: (s: Species) => string;
  private readonly heading = el('h2');
  private readonly search = el('input', 'search');
  private readonly gen = el('select');
  private readonly type = el('select');
  private readonly list = el('ul', 'picker-list');
  private readonly preview = el('canvas', 'preview');
  private readonly about = el('div', 'about');
  private readonly shiny = el('input');
  private readonly form = el('select', 'form');
  private request?: PickRequest;
  private shown: Species[] = [];
  private current?: Species;
  private animating = false;

  constructor(roster: Species[], bank: SpriteBank, name: (s: Species) => string) {
    this.roster = roster.filter((s) => s.sprite);
    this.bank = bank;
    this.name = name;
    this.el.hidden = true;

    this.search.type = 'search';
    this.search.placeholder = tr('Name or Pokédex number');
    this.search.setAttribute('aria-label', tr('Search species'));
    const option = (value: string, text: string) => Object.assign(el('option', undefined, text), { value });
    this.gen.append(option('', tr('All generations')), ...[...new Set(this.roster.map((s) => s.gen))].sort((a, b) => a - b).map((g) => option(String(g), tr('Generation {n}', { n: ROMAN[g - 1] ?? g }))));
    this.type.append(option('', tr('All types')), ...[...new Set(this.roster.flatMap((s) => s.types))].sort().map((t) => option(t, tr(t))));
    this.gen.setAttribute('aria-label', tr('Generation'));
    this.type.setAttribute('aria-label', tr('Type'));
    this.preview.width = 96;
    this.preview.height = 96;
    this.shiny.type = 'checkbox';
    const shinyLabel = el('label', 'shiny');
    shinyLabel.append(this.shiny, el('span', undefined, ` ${tr('Shiny')}`));
    this.form.setAttribute('aria-label', tr('Form'));

    const box = el('div', 'picker-box');
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-modal', 'true');
    const head = el('div', 'picker-head');
    head.append(this.heading, Object.assign(el('button', 'btn', '×'), { title: tr('Close') }));
    (head.lastChild as HTMLElement).dataset.action = 'cancel';
    const filters = el('div', 'picker-filters');
    filters.append(this.search, this.gen, this.type);
    const side = el('div', 'picker-side');
    side.append(this.preview, this.about, this.form, shinyLabel);
    const body = el('div', 'picker-body');
    body.append(this.list, side);
    const foot = el('div', 'picker-foot');
    const action = (text: string, name: string, title: string) => Object.assign(el('button', `btn${name === 'apply' ? ' primary' : ''}`, text), { title, type: 'button' });
    foot.append(
      action(tr('Automatic'), 'auto', tr('Let the lab choose again')),
      action(tr('Cancel'), 'cancel', tr('Keep the current Pokémon')),
      action(tr('Apply'), 'apply', tr('Use this Pokémon (Enter)')),
    );
    for (const [i, name] of ['auto', 'cancel', 'apply'].entries()) (foot.children[i] as HTMLElement).dataset.action = name;
    box.append(head, filters, body, foot);
    this.el.append(box);

    this.search.addEventListener('input', () => this.filter());
    this.gen.addEventListener('change', () => this.filter());
    this.type.addEventListener('change', () => this.filter());
    this.form.addEventListener('change', () => this.current && this.describe(this.current));
    this.list.addEventListener('pointerdown', (e) => {
      const id = (e.target as HTMLElement).closest<HTMLElement>('[data-id]')?.dataset.id;
      const s = id ? this.roster.find((x) => x.id === Number(id)) : undefined;
      if (s) this.choose(s);
    });
    this.list.addEventListener('dblclick', () => this.apply());
    this.el.addEventListener('click', (e) => {
      if (e.target === this.el) return this.close();
      const name = (e.target as HTMLElement).closest<HTMLElement>('[data-action]')?.dataset.action;
      if (name === 'apply') this.apply();
      else if (name === 'cancel') this.close();
      else if (name === 'auto') {
        this.request?.apply();
        this.close();
      }
    });
    this.el.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        e.stopPropagation(); // keep the agent selected
        this.close();
      }
      else if (e.key === 'Enter' && !(e.target instanceof HTMLButtonElement)) this.apply();
      else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
        e.preventDefault();
        const i = this.current ? this.shown.indexOf(this.current) : -1;
        const next = this.shown[Math.min(this.shown.length - 1, Math.max(0, i + (e.key === 'ArrowDown' ? 1 : -1)))];
        if (next) this.choose(next);
      }
    });
  }

  open(request: PickRequest): void {
    this.request = request;
    this.heading.textContent = tr('Choose a Pokémon for {name}', { name: request.title });
    this.search.value = '';
    this.gen.value = '';
    this.type.value = '';
    this.shiny.checked = request.shiny;
    const current = this.roster.find((s) => s.id === request.current.id) ?? request.current;
    this.current = current;
    // visible first, so the current species can scroll into view
    this.el.hidden = false;
    this.filter();
    this.choose(current);
    this.form.value = request.current.form ?? '';
    this.describe(current);
    this.search.focus();
    if (!this.animating) {
      this.animating = true;
      requestAnimationFrame(this.animate);
    }
  }

  close(): void {
    const request = this.request;
    this.el.hidden = true;
    this.request = undefined;
    request?.closed?.();
  }

  private apply(): void {
    if (!this.request || !this.current) return;
    const s = this.shownForm(this.current);
    this.request.apply(s.id, this.shiny.checked && s.shiny, s.form);
    this.close();
  }

  private filter(): void {
    const gen = Number(this.gen.value);
    const type = this.type.value;
    this.shown = this.roster.filter((s) => (!gen || s.gen === gen) && (!type || s.types.includes(type)) && matchSpecies(s, this.search.value));
    this.list.replaceChildren(
      ...this.shown.map((s) => {
        const item = el('li');
        item.dataset.id = String(s.id);
        // the English name, and the one in the chosen language beside it when it differs
        item.append(el('span', 'num', `#${String(s.id).padStart(3, '0')}`), el('span', 'nm', s.name), el('span', 'dim', this.name(s) === s.name ? '' : this.name(s)), typeChips(s));
        return item;
      }),
    );
    if (!this.shown.length) this.list.append(el('li', 'dim', tr('No Pokémon matches.')));
    const keep = this.current && this.shown.includes(this.current) ? this.current : this.shown[0];
    if (keep) this.choose(keep);
  }

  private choose(s: Species): void {
    const form = this.current === s ? this.form.value : '';
    this.current = s;
    for (const item of this.list.children) item.classList.toggle('selected', (item as HTMLElement).dataset.id === String(s.id));
    this.list.querySelector('.selected')?.scrollIntoView({ block: 'nearest' });
    const option = (value: string, text: string) => Object.assign(el('option', undefined, text), { value });
    this.form.replaceChildren(option('', tr('Usual form')), ...(s.forms ?? []).map((f) => option(f.key, tr('{name} form', { name: tr(f.name) }))));
    this.form.value = form;
    this.form.hidden = !s.forms?.length;
    this.describe(s);
  }

  /** The chosen species in the chosen form. */
  private shownForm(s: Species): Species {
    return withForm(s, this.form.value || undefined);
  }

  private describe(base: Species): void {
    const s = this.shownForm(base);
    this.shiny.disabled = !s.shiny;
    const rare = s.legendary ? ` · ${tr('legendary')}` : s.mythical ? ` · ${tr('mythical')}` : '';
    const title = el('div', 'title', `#${String(s.id).padStart(3, '0')} ${this.name(s)}`);
    this.about.replaceChildren(title, typeChips(s), el('div', 'dim', `${tr('Generation {n}', { n: ROMAN[s.gen - 1] ?? s.gen })}${rare}`));
  }

  private readonly animate = (t: number): void => {
    if (this.el.hidden) {
      this.animating = false;
      return;
    }
    requestAnimationFrame(this.animate);
    const g = this.preview.getContext('2d')!;
    g.clearRect(0, 0, this.preview.width, this.preview.height);
    if (!this.current) return;
    const s = this.shownForm(this.current);
    const shiny = this.shiny.checked && s.shiny;
    let set = this.bank.get(spriteKey(s, shiny));
    if (shiny && set.state === 'failed') set = this.bank.get(spriteKey(s, false));
    if (drawFrame(g, set, ['Walk', 'Idle'], t, Math.floor(t / TURN_MS) % 8, 14)) return;
    g.fillStyle = '#9c9ab8';
    g.font = '10px monospace';
    g.textAlign = 'center';
    g.fillText(set.state === 'failed' ? tr('no sprite') : tr('loading…'), 48, 52);
  };
}
