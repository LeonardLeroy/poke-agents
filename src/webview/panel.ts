import { ACTIVITY_LABEL } from '../core/activity.ts';
import { tree } from '../core/agents.ts';
import { tr, trn } from '../core/i18n.ts';
import { xpFor } from '../core/progress.ts';
import type { Species } from '../core/species.ts';
import type { Activity, AgentView } from '../shared/protocol.ts';
import { drawFrame, type SpriteSet } from './sprites.ts';

export const activityLabel = (a: Activity): string => tr(ACTIVITY_LABEL[a]);

export const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls?: string, text?: string): HTMLElementTagNameMap[K] => {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text !== undefined) node.textContent = text;
  return node;
};

export function typeChips(species: Species): HTMLElement {
  const box = el('span', 'types');
  for (const t of species.types) box.append(el('span', `type t-${t}`, tr(t)));
  return box;
}

/** Two presses on a row this close make a double press. */
const DOUBLE_MS = 400;

const clip = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);
export const count = (n: number) => (n >= 1e6 ? `${(n / 1e6).toFixed(1)}M` : n >= 1e3 ? `${(n / 1e3).toFixed(1)}k` : String(n));

export function ago(ms: number): string {
  const s = Math.max(0, Math.round(ms / 1000));
  if (s < 60) return `${s} s`;
  if (s < 3600) return `${Math.floor(s / 60)} min`;
  return `${Math.floor(s / 3600)} h ${Math.floor((s % 3600) / 60)} min`;
}

function button(text: string, action: string, title = text, disabled = false): HTMLButtonElement {
  const b = el('button', 'btn', text);
  b.dataset.action = action;
  b.title = title;
  b.disabled = disabled;
  return b;
}

function section(title: string, ...body: HTMLElement[]): HTMLElement {
  const box = el('div', 'section');
  box.append(el('h3', undefined, title), ...body);
  return box;
}

export interface Pokemon {
  species: Species;
  shiny: boolean;
  set: SpriteSet;
  nickname?: string;
  /** Only while evolution is on. */
  level?: number;
  /** Its evolution is stopped: it keeps its stage. */
  stopped?: boolean;
}

export interface PanelHooks {
  select(id?: string): void;
  open(path: string): void;
  pick(agent: AgentView): void;
  rename(agent: AgentView): void;
  shiny(agent: AgentView, on: boolean): void;
  /** Stops or resumes the evolution of the agent's Pokémon. */
  stopEvolving(agent: AgentView, on: boolean): void;
  reset(agent: AgentView): void;
  /** The + button: start a new agent in a terminal. */
  launch(): void;
  /** A row pressed twice: show the terminal of its session. */
  focus(agent: AgentView): void;
  /** Opens the live view of what the agent does. */
  watch(agent: AgentView): void;
  /** The agent's Pokémon while it is in the lab. */
  describe(id: string): Pokemon | undefined;
  speciesName(s: Species): string;
}

/** Side panel: the team tree, then the details of the selected agent. */
export class TeamPanel {
  readonly el = el('aside', 'team');
  private agents: AgentView[] = [];
  private now = Date.now();
  /** When `now` arrived: the card clocks keep running between updates. */
  private at = Date.now();
  private selected?: string;
  private readonly hooks: PanelHooks;
  private readonly portrait = el('canvas', 'portrait');
  private drawn = 0;
  /** Last press on a row, to tell a double press. */
  private last?: { id: string; t: number };
  /** The row in the Tab order, the others are reached with the arrow keys. */
  private cursor?: string;

  constructor(hooks: PanelHooks) {
    this.hooks = hooks;
    this.portrait.width = 56;
    this.portrait.height = 56;
    // rows are rebuilt twice a second, so act on press rather than on a click that could lose its target
    this.el.addEventListener('pointerdown', (e) => {
      if (e.button === 0) this.press(e);
    });
    this.el.addEventListener('click', (e) => {
      if (e.detail === 0) this.press(e); // keyboard activation of buttons
    });
    this.el.addEventListener('keydown', (e) => {
      // rows and files are not buttons: Enter and Space activate them too
      if ((e.key === 'Enter' || e.key === ' ') && !(e.target instanceof HTMLButtonElement)) {
        e.preventDefault();
        this.press(e);
      }
      // Up and Down walk the agent rows
      const row = (e.target as HTMLElement).closest<HTMLElement>('.row');
      if (row && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
        e.preventDefault();
        const rows = [...this.el.querySelectorAll<HTMLElement>('.row')];
        rows[rows.indexOf(row) + (e.key === 'ArrowUp' ? -1 : 1)]?.focus();
      }
    });
    // the last focused row is the one Tab comes back to
    this.el.addEventListener('focusin', (e) => {
      const id = (e.target as HTMLElement).closest<HTMLElement>('.row')?.dataset.id;
      if (id === undefined || id === this.cursor) return;
      this.cursor = id;
      for (const r of this.el.querySelectorAll<HTMLElement>('.row')) r.tabIndex = r.dataset.id === id ? 0 : -1;
    });
    setInterval(() => {
      if (this.selected) this.render();
    }, 1000);
    requestAnimationFrame(this.animate);
  }

  update(agents: AgentView[], now = Date.now()): void {
    this.agents = agents;
    this.now = now;
    this.at = Date.now();
    this.render();
  }

  select(id?: string): void {
    this.selected = id;
    this.render();
  }

  /** Re-reads species and nicknames after a settings change. */
  refresh(): void {
    this.render();
  }

  private press(e: Event): void {
    const target = (e.target as HTMLElement).closest<HTMLElement>('[data-action],[data-id],[data-path]');
    if (!target || (target instanceof HTMLButtonElement && target.disabled)) return;
    const { action, id, path } = target.dataset;
    if (path) return this.hooks.open(path);
    if (action === 'launch') return this.hooks.launch();
    if (id) {
      // rows are rebuilt between the presses, so a double-click is two presses on the same id
      const twice = id === this.last?.id && e.timeStamp - this.last.t < DOUBLE_MS;
      this.last = twice ? undefined : { id, t: e.timeStamp };
      const agent = this.agents.find((a) => a.id === id);
      if (twice && agent) {
        this.hooks.select(id);
        return this.hooks.focus(agent);
      }
      return this.hooks.select(id === this.selected ? undefined : id);
    }
    const agent = this.agents.find((a) => a.id === this.selected);
    if (action === 'close' || !agent) return this.hooks.select(undefined);
    if (action === 'pick') this.hooks.pick(agent);
    else if (action === 'rename') this.hooks.rename(agent);
    else if (action === 'shiny') this.hooks.shiny(agent, !this.hooks.describe(agent.id)?.shiny);
    else if (action === 'evolve') this.hooks.stopEvolving(agent, !this.hooks.describe(agent.id)?.stopped);
    else if (action === 'reset') this.hooks.reset(agent);
    else if (action === 'watch') this.hooks.watch(agent);
  }

  private render(): void {
    const items = tree(this.agents);
    const stop = [this.cursor, this.selected].find((id) => items.some((i) => i.agent.id === id)) ?? items[0]?.agent.id;
    const rows = items.map(({ agent, level }) => this.row(agent, level, agent.id === stop));
    if (!rows.length) rows.push(el('div', 'empty', tr('No active agent session. Start an agent in this workspace and it will show up here.')));
    const scroll = this.el.scrollTop;
    const focus = this.focusKey();
    const head = el('div', 'team-head');
    head.append(el('h2', undefined, tr('Team')), button('+', 'launch', tr('Start a new agent in a terminal')));
    this.el.replaceChildren(head, ...rows, ...this.details());
    this.el.scrollTop = scroll;
    if (focus) this.el.querySelector<HTMLElement>(focus)?.focus({ preventScroll: true });
  }

  /** Selector of the focused control, to give the focus back after a rebuild. */
  private focusKey(): string | undefined {
    const f = document.activeElement;
    if (!(f instanceof HTMLElement) || !this.el.contains(f)) return undefined;
    const [name, value] = Object.entries(f.dataset).find(([k]) => k === 'action' || k === 'id' || k === 'path') ?? [];
    return name && value !== undefined ? `[data-${name}="${CSS.escape(value)}"]` : undefined;
  }

  private row(agent: AgentView, level: number, tabbable: boolean): HTMLElement {
    const mon = this.hooks.describe(agent.id);
    const row = el('div', `row act-${agent.activity}${agent.id === this.selected ? ' selected' : ''}`);
    row.dataset.id = agent.id;
    row.tabIndex = tabbable ? 0 : -1;
    row.setAttribute('role', 'button');
    row.setAttribute('aria-pressed', String(agent.id === this.selected));
    row.style.paddingLeft = `${8 + level * 14}px`;
    const top = el('div', 'row-top');
    top.append(el('span', 'name', mon?.nickname ?? agent.title), el('span', 'badge', agent.maybeWaiting ? tr('Waiting?') : activityLabel(agent.activity)));
    row.append(top);
    const lv = mon?.level === undefined ? '' : ` ${tr('Lv{level}', { level: mon.level })}`;
    const line = [mon && `${this.hooks.speciesName(mon.species)}${mon.shiny ? ' ★' : ''}${lv}`, agent.detail && `${agent.tool}: ${agent.detail}`].filter(Boolean).join(' · ');
    if (line) row.append(el('div', 'detail', line));
    return row;
  }

  private details(): HTMLElement[] {
    const agent = this.agents.find((a) => a.id === this.selected);
    if (!agent) return [];
    const mon = this.hooks.describe(agent.id);
    const card = el('section', 'card');

    const who = el('div', 'who');
    who.append(el('div', 'title', mon ? `${mon.nickname ?? this.hooks.speciesName(mon.species)}${mon.shiny ? ' ★' : ''}` : agent.title));
    if (mon) {
      const sub = el('div', 'sub', `#${String(mon.species.id).padStart(3, '0')} ${this.hooks.speciesName(mon.species)} `);
      sub.append(typeChips(mon.species));
      who.append(sub);
    }
    if (mon?.level !== undefined) {
      // experience bar toward the next level
      const [from, next] = [xpFor(mon.level), xpFor(mon.level + 1)];
      const bar = el('div', 'xp');
      const fill = el('div');
      fill.style.width = `${mon.level >= 100 ? 100 : Math.min(100, Math.round(((agent.xp - from) / (next - from)) * 100))}%`;
      bar.append(fill);
      bar.title = mon.level >= 100 ? tr('Top level') : tr('Level {level} at {xp} XP', { level: mon.level + 1, xp: next });
      who.append(el('div', 'sub', tr('Lv {level} · {xp} XP', { level: mon.level, xp: agent.xp })), bar);
    }
    const kind = agent.kind === 'orchestrator' ? tr('Orchestrator') : (agent.agentType ?? tr('Sub-agent'));
    who.append(el('div', 'sub', [kind, agent.model, agent.branch && tr('branch {name}', { name: agent.branch })].filter(Boolean).join(' · ')));
    const head = el('div', 'card-head');
    head.append(this.portrait, who, button('×', 'close', tr('Close the details')));
    card.append(head);
    const watch = button(tr('Watch live'), 'watch', tr('See the files, commands and searches of this agent as it works'));
    watch.classList.add('primary', 'watch');
    watch.prepend(el('span', 'rec'));
    card.append(watch);

    if (mon) {
      const actions = el('div', 'actions');
      actions.append(
        button(tr('Change Pokémon…'), 'pick', tr('Pick any species for this agent')),
        button(`${mon.shiny ? '★' : '☆'} ${tr('Shiny')}`, 'shiny', mon.species.shiny ? tr('Toggle the shiny colors') : tr('This species has no shiny sprite yet'), !mon.species.shiny),
        ...(mon.level === undefined ? [] : [button(`${mon.stopped ? '■' : '□'} ${tr('Stop evolving')}`, 'evolve', tr('Keeps this Pokémon at its stage; it still levels up'))]),
        button(tr('Nickname…'), 'rename'),
        button(tr('Reset'), 'reset', tr('Back to the automatic Pokémon')),
      );
      card.append(actions);
    }

    const status = agent.maybeWaiting ? tr('Waiting for approval?') : activityLabel(agent.activity);
    card.append(section(tr('Now'), el('div', 'now', agent.detail ? `${status} · ${agent.tool}: ${agent.detail}` : status)));
    if (agent.task) card.append(section(tr('Task'), el('p', 'task', clip(agent.task, 400))));

    if (agent.todos.length) {
      const list = el('ul', 'todos');
      for (const todo of agent.todos) {
        const item = el('li', `todo ${todo.status}`, `${todo.status === 'completed' ? '✓' : todo.status === 'in_progress' ? '▸' : '·'} ${todo.text}`);
        list.append(item);
      }
      const done = agent.todos.filter((t) => t.status === 'completed').length;
      card.append(section(tr('Todos {done}/{total}', { done, total: agent.todos.length }), list));
    }

    if (agent.tasks.length) {
      const list = el('ul', 'history');
      for (const task of agent.tasks) {
        const state = task.endedAt === undefined ? tr('running') : task.failed ? tr('failed') : tr('ended');
        const item = el('li', task.failed ? 'error' : undefined);
        item.append(el('span', undefined, clip(task.label, 34)), el('span', 'dim', state));
        list.append(item);
      }
      card.append(section(tr('Basement'), list));
    }

    if (agent.files.length) {
      const list = el('ul', 'files');
      for (const file of [...agent.files].sort((a, b) => b.t - a.t).slice(0, 10)) {
        const name = file.path.split(/[\\/]/).pop() ?? file.path;
        const item = el('li', 'file');
        item.dataset.path = file.path;
        item.title = tr('Open {path}', { path: file.path });
        item.tabIndex = 0;
        item.setAttribute('role', 'button');
        item.append(el('span', file.write ? 'mark write' : 'mark', file.write ? '✎' : '◦'), el('span', undefined, name), el('span', 'dim', ` ${clip(file.path.slice(0, -name.length), 40)}`));
        list.append(item);
      }
      card.append(section(tr('Files'), list));
    }

    if (agent.history.length) {
      const list = el('ul', 'history');
      for (const action of agent.history.slice(-8).reverse()) {
        const item = el('li', action.error ? 'error' : undefined);
        item.append(el('span', undefined, clip(`${action.tool} ${action.detail}`.trim(), 34)), el('span', 'dim', action.ms === undefined ? '…' : `${(action.ms / 1000).toFixed(1)} s`));
        list.append(item);
      }
      card.append(section(tr('Recent'), list));
    }

    const now = this.now + Date.now() - this.at;
    const stats = el('dl', 'stats');
    const stat = (k: string, v: string) => stats.append(el('dt', undefined, k), el('dd', undefined, v));
    stat(tr('Tokens'), tr('{out} out · {context} context', { out: count(agent.tokens.output), context: count(agent.tokens.context) }));
    stat(tr('Tools'), `${trn(agent.toolCount, '{n} call', '{n} calls')} · ${trn(agent.errorCount, '{n} error', '{n} errors')}`);
    stat(tr('Started'), tr('{time} ago', { time: ago(now - agent.startedAt) }));
    stat(tr('Last event'), tr('{time} ago', { time: ago(now - agent.lastEventAt) }));
    if (agent.cwd) stat(tr('Folder'), agent.cwd);
    card.append(section(tr('Stats'), stats));
    return [card];
  }

  private readonly animate = (t: number): void => {
    requestAnimationFrame(this.animate);
    if (!this.selected || !this.portrait.isConnected || t - this.drawn < 60) return;
    this.drawn = t;
    const g = this.portrait.getContext('2d')!;
    g.clearRect(0, 0, this.portrait.width, this.portrait.height);
    const mon = this.hooks.describe(this.selected);
    if (mon) drawFrame(g, mon.set, ['Idle', 'Walk'], t, 0, 8);
  };
}
