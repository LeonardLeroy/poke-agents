/** The ⚙ panel: every setting of the extension, written to the configuration as soon as it changes. */
import { type Setting, SETTINGS } from '../core/settings.ts';
import { el } from './panel.ts';
import { tr } from '../core/i18n.ts';
import { ROMAN } from './picker.ts';

const label = (v: string | number) => (typeof v === 'number' ? tr('Gen {n}', { n: ROMAN[v - 1] ?? v }) : tr(v));

export class SettingsPanel {
  readonly el = el('div', 'picker');
  onChange?: (key: string, value: unknown) => void;
  /** Opens the settings editor, on one setting when given. */
  onOpenEditor?: (key?: string) => void;
  private readonly closer = Object.assign(el('button', 'btn', '×'), { title: tr('Close'), type: 'button' });
  /** Shows a value in the control of its setting. */
  private readonly show = new Map<string, (value: unknown) => void>();

  constructor() {
    this.el.hidden = true;
    const box = el('div', 'picker-box settings');
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-modal', 'true');
    box.setAttribute('aria-label', tr('Settings'));
    const head = el('div', 'picker-head');
    head.append(el('h2', undefined, tr('Settings')), this.closer);
    const body = el('div', 'settings-body');
    for (const group of new Set(SETTINGS.map((s) => s.group))) {
      body.append(el('h3', undefined, tr(group)));
      for (const s of SETTINGS.filter((s) => s.group === group)) body.append(this.row(s));
    }
    const foot = el('div', 'picker-foot');
    const all = Object.assign(el('button', 'btn', tr('All settings')), { type: 'button', title: tr('Open the settings editor') });
    all.addEventListener('click', () => this.onOpenEditor?.());
    foot.append(all);
    box.append(head, body, foot);
    this.el.append(box);
    this.el.addEventListener('click', (e) => {
      if (e.target === this.el || e.target === this.closer) this.close();
    });
  }

  open(): void {
    this.el.hidden = false;
    this.closer.focus();
  }

  close(): void {
    this.el.hidden = true;
  }

  /** The values from the host, after any change made here or in the settings editor. */
  update(values: Record<string, unknown>): void {
    for (const [key, show] of this.show) show(values[key]);
  }

  private row(s: Setting): HTMLElement {
    const row = el('div', 'setting');
    const id = `setting-${s.key}`;
    const name = Object.assign(el('label', undefined, tr(s.label)), { htmlFor: id });
    const set = (value: unknown) => this.onChange?.(s.key, value);
    if (s.type === 'boolean') {
      const box = Object.assign(el('input'), { type: 'checkbox', id });
      box.addEventListener('change', () => set(box.checked));
      this.show.set(s.key, (v) => (box.checked = v === true));
      row.append(box, name);
    } else if (s.type === 'enum') {
      const select = Object.assign(el('select'), { id });
      for (const v of s.values) select.append(Object.assign(el('option', undefined, typeof v === 'number' ? String(v) : tr(v)), { value: String(v) }));
      select.addEventListener('change', () => set(s.values.find((v) => String(v) === select.value)));
      this.show.set(s.key, (v) => (select.value = String(v)));
      row.append(name, select);
    } else if (s.type === 'number') {
      const input = Object.assign(el('input'), { type: 'number', id, min: String(s.min), step: s.integer ? '1' : 'any' });
      input.addEventListener('change', () => {
        if (input.value !== '' && Number(input.value) >= s.min) set(Number(input.value));
      });
      // not while it is being typed in
      this.show.set(s.key, (v) => document.activeElement !== input && (input.value = String(v ?? '')));
      row.append(name, input);
    } else if (s.type === 'list') {
      row.classList.add('wide');
      const chips = el('div', 'chips');
      chips.id = id;
      let picked: unknown[] = [];
      for (const v of s.values) {
        const chip = Object.assign(el('button', 'chip', label(v)), { type: 'button' });
        chip.setAttribute('aria-pressed', 'false');
        chip.dataset.value = String(v);
        chip.addEventListener('click', () => set(picked.includes(v) ? picked.filter((p) => p !== v) : [...picked, v]));
        chips.append(chip);
      }
      this.show.set(s.key, (value) => {
        picked = Array.isArray(value) ? value : [];
        for (const [i, chip] of [...chips.children].entries()) chip.setAttribute('aria-pressed', String(picked.includes(s.values[i])));
      });
      row.append(el('span', 'setting-name', tr(s.label)), chips);
    } else if (s.type === 'text') {
      row.classList.add('wide');
      const value = el('code', 'setting-text');
      const open = Object.assign(el('button', 'btn', tr('Edit…')), { type: 'button', id, title: tr('Open the settings editor on this setting') });
      open.addEventListener('click', () => this.onOpenEditor?.(s.key));
      this.show.set(s.key, (v) => (value.textContent = typeof v === 'string' && v.trim() ? v : tr('not set')));
      row.append(name, open, value);
    } else {
      const open = Object.assign(el('button', 'btn', tr('Edit…')), { type: 'button', id, title: tr('Open the settings editor') });
      open.addEventListener('click', () => this.onOpenEditor?.());
      row.append(name, open);
    }
    if (s.hint) row.append(el('p', 'dim', tr(s.hint)));
    return row;
  }
}
