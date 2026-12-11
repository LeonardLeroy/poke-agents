import './style.css';
import pokedex from '../../data/pokedex.json';
import { announcements, summary } from '../core/announce.ts';
import { FrameStats } from '../core/frame.ts';
import { tr } from '../core/i18n.ts';
import type { Dex } from '../core/pokedex.ts';
import { findSpecies, type Species, withForm } from '../core/species.ts';
import { type AgentView, DEFAULT_CONFIG, type Override, type ViewConfig } from '../shared/protocol.ts';
import { Pokedex } from './dex.ts';
import { Editor } from './editor.ts';
import { connect } from './host.ts';
import { Lab } from './lab.ts';
import { el, TeamPanel } from './panel.ts';
import { SpeciesPicker } from './picker.ts';
import { SettingsPanel } from './settings.ts';
import { StatsPanel } from './stats.ts';
import { SpriteBank } from './sprites.ts';

const roster = pokedex.species as Species[];
const host = connect();
const bank = new SpriteBank((key) => host.post({ type: 'sprite', key }));
const app = document.getElementById('app')!;
const stage = document.createElement('main');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
let config: ViewConfig = DEFAULT_CONFIG;
let selected: string | undefined;

const lab = new Lab(stage, bank, roster);
const name = (s: Species) => lab.actors.speciesName(s);
const picker = new SpeciesPicker(roster, bank, name);
const dexView = new Pokedex(roster, bank, name);
let dex: Dex = {};
/** Merges a change into the agent's saved choices; undefined fields are dropped by the host. */
const override = (id: string, change: Override) => host.post({ type: 'override', id, override: { ...config.overrides[id], ...change } });

const panel = new TeamPanel({
  select,
  open: (path) => host.post({ type: 'open', path }),
  pick: (agent) => {
    const mon = lab.actors.info(agent.id);
    if (mon) picker.open({ title: agent.title, current: mon.species, shiny: mon.shiny, apply: (species, shiny, form) => override(agent.id, { species, shiny, form, pickedAt: species === undefined ? undefined : agent.level }) });
  },
  rename: (agent) => host.post({ type: 'rename', id: agent.id, title: agent.title }),
  shiny: (agent, on) => override(agent.id, { shiny: on }),
  stopEvolving: (agent, on) => override(agent.id, { stopAt: on ? agent.level : undefined }),
  reset: (agent) => host.post({ type: 'override', id: agent.id }),
  launch: () => {
    select(undefined); // a selection lost while picking would close the picker
    const choices = roster.filter((s) => s.sprite);
    const current = choices[Math.floor(Math.random() * choices.length)]!;
    // Automatic launches without a species: the lab picks one as for any session
    picker.open({ title: tr('the new agent'), current, shiny: false, apply: (species, shiny, form) => host.post({ type: 'launch', species, shiny, form }) });
  },
  focus: (agent) => host.post({ type: 'focusTerminal', id: agent.id }),
  watch: (agent) => {
    watched = { id: agent.id, title: agent.title, sent: '' };
    host.post({ type: 'watch', ...lookOf(watched) });
    watched.sent = JSON.stringify(lookOf(watched));
  },
  describe: (id) => lab.actors.info(id),
  speciesName: name,
});

/** The agent last opened in the live view, and its look as last sent. */
let watched: { id: string; title: string; sent: string } | undefined;
const lookOf = (w: { id: string; title: string }) => {
  const mon = lab.actors.info(w.id);
  return { id: w.id, name: mon ? (mon.nickname ?? name(mon.species)) : w.title, key: mon?.set.key, level: mon?.level };
};
// a new species, shiny, nickname, evolution or level shows in the live view too
setInterval(() => {
  if (!watched || !lab.actors.info(watched.id)) return;
  const look = lookOf(watched);
  const json = JSON.stringify(look);
  if (json === watched.sent) return;
  watched.sent = json;
  host.post({ type: 'look', ...look });
}, 1000);

function select(id?: string): void {
  selected = id;
  if (!id) picker.close(); // the picker always works on the selected agent
  lab.select(id);
  panel.select(id);
}

function configure(next: ViewConfig): void {
  config = next;
  lab.configure({ ...next, reducedMotion: next.reducedMotion || reducedMotion.matches });
  panel.refresh();
}

lab.onSelect = select;
lab.onOpen = (id) => host.post({ type: 'focusTerminal', id });
lab.onDex = () => dexView.open(dex);
const settings = new SettingsPanel();
lab.onSettings = () => settings.open();
const stats = new StatsPanel();
// sub-agent ids start with their session id
lab.onStats = () => stats.open(selected?.split('/')[0]);
lab.onMove = () => host.post({ type: 'move' });
stats.onRequest = () => host.post({ type: 'stats' });
stats.onExport = () => host.post({ type: 'exportStats' });
settings.onChange = (key, value) => host.post({ type: 'setting', key, value });
settings.onEdit = (key) => host.post({ type: 'editSetting', key });
settings.onTool = (command) => host.post({ type: 'runTool', command });
settings.describe = (p) => {
  const s = findSpecies(roster, p.species);
  return s ? `#${String(s.id).padStart(3, '0')} ${name(s)}${p.shiny && s.shiny ? ' ★' : ''}` : String(p.species);
};
settings.onPick = (key, current) => {
  const found = current && findSpecies(roster, current.species);
  const choices = roster.filter((s) => s.sprite);
  settings.close(); // the picker shows over the lab, then the settings come back
  picker.open({
    title: tr('new sessions'),
    current: found ? withForm(found, current.form) : choices[Math.floor(Math.random() * choices.length)]!,
    shiny: current?.shiny === true,
    apply: (species, shiny, form) => host.post({ type: 'setting', key, value: species === undefined ? {} : { species, shiny, form } }),
    closed: () => settings.open(),
  });
};
lab.actors.onSeen = (agent, species, shiny) => host.post({ type: 'seen', id: agent.id, kind: agent.kind, species: species.id, shiny });
const editor = new Editor(lab);
lab.onEdit = () => editor.toggle();
editor.onSave = (layout) => host.post({ type: 'layout', layout });
editor.onExport = (layout) => host.post({ type: 'exportLayout', layout });
editor.onImport = () => host.post({ type: 'importLayout' });
editor.onBiome = (biome) => host.post({ type: 'biome', biome });
editor.onSeason = (season) => host.post({ type: 'season', season });
stage.append(editor.el);
app.append(stage, panel.el, picker.el, dexView.el, settings.el, stats.el);
const hour = new URLSearchParams(location.search).get('hour');
if (hour !== null && Number.isFinite(Number(hour))) lab.hour = Number(hour);
const sky = new URLSearchParams(location.search).get('sky');
if (sky === 'clear' || sky === 'rain' || sky === 'sun' || sky === 'sand') lab.sky = sky;
if (new URLSearchParams(location.search).has('perf')) lab.perf = new FrameStats();
if (new URLSearchParams(location.search).has('basement')) lab.toggleBasement(true);
reducedMotion.addEventListener('change', () => configure(config));
// a closing overlay gives the focus back to the control that opened it
const overlays: HTMLElement[] = [picker.el, dexView.el, settings.el, stats.el];
let opener: HTMLElement | undefined;
addEventListener('focusin', (e) => {
  if (e.target instanceof HTMLElement && !overlays.some((o) => o.contains(e.target as Node))) opener = e.target;
});
new MutationObserver((records) => {
  // only a change from shown to hidden: close() also runs on overlays already hidden
  if (!records.some((r) => r.oldValue === null && overlays.includes(r.target as HTMLElement) && (r.target as HTMLElement).hidden) ||!overlays.every((o) => o.hidden) || !opener) return;
  // the team panel rebuilds its buttons: find the same action again
  const action = opener.dataset.action;
  (opener.isConnected ? opener : action ? document.querySelector<HTMLElement>(`[data-action="${CSS.escape(action)}"]`) : null)?.focus();
}).observe(app, { subtree: true, attributes: true, attributeFilter: ['hidden'], attributeOldValue: true });
addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  if (!stats.el.hidden) stats.close();
  else if (!settings.el.hidden) settings.close();
  else if (!dexView.el.hidden) dexView.close();
  else if (!picker.el.hidden) picker.close();
  else if (!editor.escape()) select(undefined);
});

/** Screen reader news: merged, and at most one message every few seconds. */
const SAY_MS = 4000;
const live = el('div', 'sr-only');
live.setAttribute('role', 'status');
live.setAttribute('aria-live', 'polite');
let news: string[] = [];
let saidAt = 0;
let sayTimer: ReturnType<typeof setTimeout> | undefined;
function say(lines: string[]): void {
  news.push(...lines);
  if (!news.length || sayTimer) return;
  sayTimer = setTimeout(() => {
    sayTimer = undefined;
    saidAt = Date.now();
    live.textContent = `${news.join('. ')}.`;
    news = [];
  }, Math.max(0, saidAt + SAY_MS - Date.now()));
}
/** The last snapshot, none before the first: the agents already there are not news. */
let previous: AgentView[] | undefined;
lab.canvas.setAttribute('role', 'img');
lab.canvas.setAttribute('aria-label', summary([]));
app.append(live);

host.listen((m) => {
  if (m.type === 'agents') {
    if (previous) say(announcements(previous, m.agents, (a) => lab.actors.info(a.id)?.nickname ?? a.title));
    previous = m.agents;
    const label = summary(m.agents);
    if (lab.canvas.getAttribute('aria-label') !== label) lab.canvas.setAttribute('aria-label', label);
    lab.update(m.agents, m.now);
    panel.update(m.agents, m.now);
    if (selected && !m.agents.some((a) => a.id === selected)) select(undefined);
  } else if (m.type === 'sprite') bank.receive(m);
  else if (m.type === 'config') configure(m.config);
  else if (m.type === 'dex') {
    dex = m.dex;
    dexView.update(dex);
  } else if (m.type === 'layout') editor.load(m.layout, m.biome, m.season);
  else if (m.type === 'settings') settings.update(m.values);
  else if (m.type === 'select') select(m.id);
  else if (m.type === 'stats') stats.update(m.sessions);
});
panel.update([]);
host.post({ type: 'ready' });
