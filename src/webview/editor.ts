/**
 * The layout editor: a palette over the lab, and the pointer and keys on its floor while it is open. Changes go to a
 * draft the lab shows live; Done saves it once every activity keeps a workstation in reach of the door.
 */
import { type Biome, BIOMES, defaultLayout } from '../core/biome.ts';
import { type SeasonChoice, SEASONS } from '../core/season.ts';
import {
  boxOf,
  clampItem,
  COLS,
  fits,
  FLOOR_TOP,
  H,
  KINDS,
  type KindId,
  type Layout,
  type Material,
  MATERIALS,
  onTile,
  type Placed,
  ROWS,
  type Survey,
  survey,
  TILE,
  W,
} from '../core/layout.ts';
import { label } from './font.ts';
import type { Lab } from './lab.ts';
import { activityLabel, el } from './panel.ts';
import { tr } from '../core/i18n.ts';
import { C, makeCanvas, Pix } from './pix.ts';
import { drawItem, drawMaterial, nameOf } from './scene.ts';

type Tool = { kind: KindId } | { material: Material };
const keyOf = (tool?: Tool) => tool && ('kind' in tool ? tool.kind : tool.material);
/** Moves and new pieces snap to this many pixels. */
const snap = (v: number) => Math.round(v / 4) * 4;
const onFloor = (x: number, y: number) => x >= 0 && x < W && y >= FLOOR_TOP * TILE && y < H;
/** Where a new piece of a kind can be put: anywhere in the room for a wall piece, which goes up the wall. */
const canPut = (kind: KindId, x: number, y: number) => (KINDS[kind].wall ? x >= 0 && x < W && y >= 0 && y < H : onFloor(x, y));
/** How many items of its kind come before `items[i]`, for its seeded art. */
const nth = (items: readonly Placed[], i: number) => items.slice(0, i).filter((it) => it.kind === items[i]!.kind).length;
const button = (text: string, title: string, run: () => void, cls = 'btn') => {
  const b = Object.assign(el('button', cls, text), { type: 'button', title });
  b.addEventListener('click', run);
  return b;
};

export class Editor {
  readonly el = el('div', 'editor');
  onSave?: (layout?: Layout) => void;
  onExport?: (layout: Layout) => void;
  onImport?: () => void;
  /** Another scene picked; the host answers with its saved layout. */
  onBiome?: (biome: Biome) => void;
  /** Another season picked, or `auto` to follow the calendar. */
  onSeason?: (season: SeasonChoice) => void;
  private readonly lab: Lab;
  /** Each biome has its own layout: the saved one is the biome's. */
  private biome: Biome = 'lab';
  private saved: Layout = defaultLayout('lab');
  /** The layout being edited, shown in the lab; none while closed. */
  private draft?: Layout;
  private facts: Survey = survey(this.saved);
  /** The furniture previews of the palette, drawn again in each biome. */
  private readonly previews: [KindId, HTMLCanvasElement, HTMLButtonElement][] = [];
  private selected?: number;
  /** A piece to add or a floor to paint, picked in the palette. */
  private tool?: Tool;
  private drag?: { i: number; dx: number; dy: number; at: Placed; ok: boolean; moved: boolean };
  /** The pointer on the lab, in world pixels. */
  private pointer?: [number, number];
  private painting = false;
  private note?: { text: string; until: number };
  private readonly status = el('p', 'editor-status');
  private readonly scene = Object.assign(el('select'), { id: 'editor-scene' });
  private readonly season = Object.assign(el('select'), { id: 'editor-season' });
  private readonly tools = new Map<string, HTMLButtonElement>();
  private readonly flip = button(tr('Flip'), tr('Turn the selected piece around (F)'), () => this.turn());
  private readonly remove = button(tr('Remove'), tr('Remove the selected piece (Delete)'), () => this.drop());
  private readonly done = button(tr('Done'), tr('Save the layout'), () => this.finish(), 'btn primary');

  constructor(lab: Lab) {
    this.lab = lab;
    this.el.hidden = true;
    this.el.setAttribute('role', 'dialog');
    this.el.setAttribute('aria-label', tr('Lab layout'));
    const pieces = el('div', 'palette');
    for (const [id, kind] of Object.entries(KINDS) as [KindId, (typeof KINDS)[KindId]][]) {
      const [canvas] = makeCanvas(kind.box.w, kind.box.h);
      const b = this.paletteButton(id, '', canvas, { kind: id });
      this.previews.push([id, canvas, b]);
      pieces.append(b);
    }
    this.drawPalette();
    const floors = el('div', 'palette');
    for (const [m, name] of Object.entries(MATERIALS) as [Material, string][]) {
      const [canvas, ctx] = makeCanvas(TILE, TILE);
      drawMaterial(new Pix(ctx), m, 0, 0);
      floors.append(this.paletteButton(m, tr(name), canvas, { material: m }));
    }
    const head = el('div', 'picker-head');
    head.append(el('h2', undefined, tr('Lab layout')));
    for (const b of BIOMES) this.scene.append(Object.assign(el('option', undefined, tr(b)), { value: b }));
    this.scene.addEventListener('change', () => this.onBiome?.(this.scene.value as Biome));
    const scene = el('div', 'editor-scene');
    scene.append(Object.assign(el('label', undefined, tr('Scene')), { htmlFor: this.scene.id }), this.scene, el('span', 'dim', tr('Each scene keeps its own layout.')));
    this.season.append(Object.assign(el('option', undefined, tr('Follows the calendar')), { value: 'auto' }));
    for (const s of SEASONS) this.season.append(Object.assign(el('option', undefined, tr(s)), { value: s }));
    this.season.addEventListener('change', () => this.onSeason?.(this.season.value as SeasonChoice));
    const season = el('div', 'editor-scene');
    season.append(Object.assign(el('label', undefined, tr('Season')), { htmlFor: this.season.id }), this.season, el('span', 'dim', tr('The same in every scene.')));
    const help = tr('Drag a piece to move it, or click it, then F turns it around and Delete removes it. Pick a piece or a floor below, then click or drag on the lab. Escape drops what you picked.');
    const selection = el('div', 'actions');
    selection.append(this.flip, this.remove);
    const foot = el('div', 'editor-foot');
    foot.append(
      button(tr('Reset'), tr('Back to the lab as it ships'), () => this.change(defaultLayout(this.biome))),
      button(tr('Export'), tr('Save this layout to a JSON file'), () => this.draft && this.onExport?.(this.draft)),
      button(tr('Import'), tr('Load a layout from a JSON file'), () => this.onImport?.()),
      button(tr('Cancel'), tr('Drop the changes'), () => this.close()),
      this.done,
    );
    this.el.append(head, scene, season, el('p', 'dim', help), el('h3', undefined, tr('Furniture')), pieces, el('h3', undefined, tr('Floor')), floors, selection, this.status, foot);
    addEventListener('keydown', (e) => this.key(e));
  }

  /** The biome and its saved layout from the host; an import, a reset or another biome while editing replaces the draft. */
  load(layout: Layout | undefined, biome: Biome, season: SeasonChoice = 'auto'): void {
    this.scene.value = biome;
    this.season.value = season;
    this.lab.setSeason(season);
    const next = layout ?? defaultLayout(biome);
    if (biome === this.biome && JSON.stringify(next) === JSON.stringify(this.saved)) return;
    if (biome !== this.biome) {
      this.biome = biome;
      this.drawPalette();
    }
    this.saved = next;
    if (this.draft) this.change(next);
    else this.lab.show(next, biome);
  }

  /** The palette's furniture as the biome draws it, with its name there. */
  private drawPalette(): void {
    for (const [id, canvas, b] of this.previews) {
      const { box, activity } = KINDS[id];
      const ctx = canvas.getContext('2d')!;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      drawItem(new Pix(ctx), { kind: id, x: -box.x, y: -box.y }, 0, this.biome);
      const name = tr(nameOf(this.biome, id));
      b.title = activity ? `${name} · ${activityLabel(activity)}` : name;
      b.setAttribute('aria-label', b.title);
    }
  }

  /** The ✎ button: opens the editor, or saves and closes it. */
  toggle(): void {
    if (this.draft) this.finish();
    else {
      this.el.hidden = false;
      this.lab.edit = this;
      this.change(this.saved);
    }
  }

  /** Escape drops the tool, then the selection. True while the editor is open: the key is its own. */
  escape(): boolean {
    if (!this.draft) return false;
    if (this.tool) this.tool = undefined;
    else this.selected = undefined;
    this.refresh();
    return true;
  }

  down(x: number, y: number): boolean {
    const items = this.draft!.items;
    this.pointer = [x, y];
    if (this.tool && 'material' in this.tool) {
      this.painting = true;
      this.paint(x, y, x, y);
      return true;
    }
    if (this.tool) {
      if (!canPut(this.tool.kind, x, y)) return false;
      const at = this.placed(this.tool.kind, x, y);
      const next = [...items, at];
      if (fits(next, items.length)) this.change({ ...this.draft!, items: next }, items.length);
      else this.say(tr('No room there.'));
      return true;
    }
    const i = this.itemAt(x, y);
    this.selected = i;
    this.refresh();
    if (i === undefined) return false;
    const { x: ix, y: iy } = items[i]!;
    this.drag = { i, dx: x - ix, dy: y - iy, at: items[i]!, ok: true, moved: false };
    return true;
  }

  move(x: number, y: number, held: boolean): void {
    const [px, py] = this.pointer ?? [x, y];
    this.pointer = [x, y];
    if (this.painting && held) this.paint(px, py, x, y);
    const drag = this.drag;
    if (!drag || !held) return;
    const items = this.draft!.items;
    const from = items[drag.i]!;
    const at = clampItem({ ...from, x: from.x + snap(x - drag.dx - from.x), y: from.y + snap(y - drag.dy - from.y) });
    drag.moved ||= at.x !== from.x || at.y !== from.y;
    drag.at = at;
    drag.ok = fits(items.map((it, i) => (i === drag.i ? at : it)), drag.i);
  }

  up(): void {
    this.painting = false;
    const drag = this.drag;
    this.drag = undefined;
    if (!drag?.moved) return;
    if (drag.ok) this.change({ ...this.draft!, items: this.draft!.items.map((it, i) => (i === drag.i ? drag.at : it)) }, drag.i);
    else this.say(tr(KINDS[drag.at.kind].wall ? 'No room there: something already hangs on the wall there.' : 'No room there: it would stand on other furniture or in the doorway.'));
  }

  /** The tile grid, blocked tiles and those out of reach, workstation spots, the selection and what the pointer would do. */
  draw(p: Pix): void {
    const items = this.draft!.items;
    const { solid, reach, stations } = this.facts;
    for (let r = FLOOR_TOP; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        if (solid[r * COLS + c]) p.rect(c * TILE, r * TILE, TILE, TILE, 'rgba(255, 90, 90, 0.2)');
        else if (!reach[r * COLS + c]) p.rect(c * TILE, r * TILE, TILE, TILE, 'rgba(10, 8, 24, 0.45)');
      }
    }
    for (let x = TILE; x < W; x += TILE) p.v(x, FLOOR_TOP * TILE, H - FLOOR_TOP * TILE, 'rgba(255, 255, 255, 0.15)');
    for (let y = (FLOOR_TOP + 1) * TILE; y < H; y += TILE) p.h(0, y, W, 'rgba(255, 255, 255, 0.15)');
    // where Pokémon stand to work: green in reach of the door, red out of it
    for (const s of stations) p.rect(s.x - 1, s.y - 1, 3, 3, onTile(reach, s.x, s.y) ? C.g4 : C.r3);
    if (this.selected !== undefined && !this.drag?.moved) this.outline(p, items[this.selected]!, C.y3, true);
    const [x, y] = this.pointer ?? [-1, -1];
    const tool = this.tool;
    let ghost: { at: Placed; ok: boolean; n: number } | undefined;
    if (this.drag?.moved) ghost = { ...this.drag, n: nth(items, this.drag.i) };
    else if (tool && 'kind' in tool && canPut(tool.kind, x, y)) {
      const at = this.placed(tool.kind, x, y);
      ghost = { at, ok: fits([...items, at], items.length), n: items.filter((it) => it.kind === tool.kind).length };
    }
    if (ghost) {
      p.ctx.globalAlpha = 0.75;
      drawItem(p, ghost.at, ghost.n, this.biome);
      p.ctx.globalAlpha = 1;
      this.outline(p, ghost.at, ghost.ok ? C.g4 : C.r3, false);
    }
    if (tool && 'material' in tool && onFloor(x, y)) {
      p.ctx.strokeStyle = C.y3;
      p.ctx.strokeRect(Math.floor(x / TILE) * TILE + 0.5, Math.floor(y / TILE) * TILE + 0.5, TILE - 1, TILE - 1);
    }
  }

  private outline(p: Pix, item: Placed, color: string, named: boolean): void {
    const b = boxOf(item);
    p.ctx.strokeStyle = color;
    p.ctx.strokeRect(b.x + 0.5, b.y + 0.5, b.w - 1, b.h - 1);
    if (!named) return;
    const tag = label(tr(nameOf(this.biome, item.kind)), C.y4);
    p.ctx.drawImage(tag, Math.max(2, Math.min(W - tag.width - 2, Math.round(b.x + b.w / 2 - tag.width / 2))), b.y < 14 ? b.y + b.h + 2 : b.y - tag.height - 1);
  }

  private paletteButton(key: string, title: string, canvas: HTMLCanvasElement, tool: Tool): HTMLButtonElement {
    const b = button('', title, () => {
      this.tool = keyOf(this.tool) === key ? undefined : tool;
      if (this.tool) this.selected = undefined;
      this.refresh();
    });
    b.setAttribute('aria-label', title);
    b.setAttribute('aria-pressed', 'false');
    b.append(canvas);
    this.tools.set(key, b);
    return b;
  }

  /** A new piece of a kind centered on a world position, kept in the room. */
  private placed(kind: KindId, x: number, y: number): Placed {
    const { box } = KINDS[kind];
    return clampItem({ kind, x: snap(x - box.x - box.w / 2), y: snap(y - box.y - box.h / 2) });
  }

  /** The smallest piece under a world position: a lamp before the rug it stands on. */
  private itemAt(x: number, y: number): number | undefined {
    let best: number | undefined;
    let area = Infinity;
    this.draft!.items.forEach((item, i) => {
      const b = boxOf(item);
      if (x < b.x || y < b.y || x >= b.x + b.w || y >= b.y + b.h || b.w * b.h >= area) return;
      [best, area] = [i, b.w * b.h];
    });
    return best;
  }

  /** Paints the picked material on the tiles along a stroke of the pointer. */
  private paint(x0: number, y0: number, x1: number, y1: number): void {
    const tool = this.tool;
    if (!tool || !('material' in tool)) return;
    const rows = this.draft!.floor.map((row) => row.split(''));
    const steps = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 4);
    for (let i = 0; i <= steps; i++) {
      const c = Math.floor((x0 + ((x1 - x0) * i) / Math.max(1, steps)) / TILE);
      const r = Math.floor((y0 + ((y1 - y0) * i) / Math.max(1, steps)) / TILE) - FLOOR_TOP;
      if (c >= 0 && c < COLS && r >= 0 && r < ROWS - FLOOR_TOP) rows[r]![c] = tool.material;
    }
    const floor = rows.map((row) => row.join(''));
    if (floor.some((row, r) => row !== this.draft!.floor[r])) this.change({ ...this.draft!, floor });
  }

  private turn(): void {
    const i = this.selected;
    if (i === undefined || !this.draft) return;
    const { flip, ...item } = this.draft.items[i]!;
    const at = clampItem(flip ? item : { ...item, flip: true });
    const items = this.draft.items.map((it, j) => (j === i ? at : it));
    if (fits(items, i)) this.change({ ...this.draft, items }, i);
    else this.say(tr('No room to turn it around here.'));
  }

  private drop(): void {
    const i = this.selected;
    if (i === undefined || !this.draft) return;
    this.change({ ...this.draft, items: this.draft.items.filter((_, j) => j !== i) });
  }

  private key(e: KeyboardEvent): void {
    if (!this.draft || e.ctrlKey || e.metaKey || e.altKey || e.target instanceof HTMLInputElement) return;
    if (e.key === 'f' || e.key === 'F') this.turn();
    else if (e.key === 'Delete' || e.key === 'Backspace') this.drop();
    else return;
    e.preventDefault();
  }

  /** Shows a draft in the lab, with an item to select in it. */
  private change(next: Layout, selected?: number): void {
    this.draft = next;
    this.facts = survey(next);
    this.selected = selected;
    this.lab.show(next, this.biome);
    this.refresh();
  }

  private finish(): void {
    const draft = this.draft;
    if (!draft) return;
    if (this.facts.missing.length) return this.say(tr('Give every activity a workstation in reach of the door first.'));
    this.saved = draft;
    this.onSave?.(JSON.stringify(draft) === JSON.stringify(defaultLayout(this.biome)) ? undefined : draft);
    this.close();
  }

  private close(): void {
    this.draft = undefined;
    this.drag = undefined;
    this.tool = undefined;
    this.painting = false;
    this.el.hidden = true;
    this.lab.edit = undefined;
    this.lab.canvas.style.cursor = '';
    this.lab.show(this.saved, this.biome);
  }

  private say(text: string): void {
    this.note = { text, until: performance.now() + 2500 };
    this.refresh();
    setTimeout(() => this.refresh(), 2600);
  }

  private refresh(): void {
    const key = keyOf(this.tool);
    for (const [k, b] of this.tools) b.setAttribute('aria-pressed', String(k === key));
    this.flip.disabled = this.remove.disabled = this.selected === undefined;
    const { missing } = this.facts;
    this.done.disabled = missing.length > 0;
    const note = this.note && performance.now() < this.note.until ? this.note.text : undefined;
    const gap = missing.length ? tr('No workstation in reach of the door for: {list}.', { list: missing.map(activityLabel).join(', ') }) : undefined;
    this.status.textContent = note ?? gap ?? tr('Every activity has a workstation in reach.');
    this.status.classList.toggle('warn', Boolean(note ?? gap));
    if (this.draft) this.lab.canvas.style.cursor = this.tool ? 'crosshair' : '';
  }
}
