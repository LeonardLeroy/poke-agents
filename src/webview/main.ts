import './style.css';
import pokedex from '../../data/pokedex.json';
import type { Dex } from '../core/pokedex.ts';
import type { Species } from '../core/species.ts';
import { DEFAULT_CONFIG, type Override, type ViewConfig } from '../shared/protocol.ts';
import { Pokedex } from './dex.ts';
import { Editor } from './editor.ts';
import { connect } from './host.ts';
import { Lab } from './lab.ts';
import { TeamPanel } from './panel.ts';
import { SpeciesPicker } from './picker.ts';
import { SettingsPanel } from './settings.ts';
import { StatsPanel } from './stats.ts';
import { play, sound } from './sound.ts';
import { SpriteBank } from './sprites.ts';
import { TimelineView } from './timeline.ts';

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
    if (mon) picker.open({ title: agent.title, current: mon.species, shiny: mon.shiny, apply: (species, shiny) => override(agent.id, { species, shiny }) });
  },
  rename: (agent) => host.post({ type: 'rename', id: agent.id, title: agent.title }),
  shiny: (agent, on) => override(agent.id, { shiny: on }),
  reset: (agent) => host.post({ type: 'override', id: agent.id }),
  launch: () => {
    select(undefined); // a selection lost while picking would close the picker
    const choices = roster.filter((s) => s.sprite);
    const current = choices[Math.floor(Math.random() * choices.length)]!;
    // Automatic launches without a species: the lab picks one as for any session
    picker.open({ title: 'the new agent', current, shiny: false, apply: (species, shiny) => host.post({ type: 'launch', species, shiny }) });
  },
  focus: (agent) => host.post({ type: 'focusTerminal', id: agent.id }),
  describe: (id) => lab.actors.info(id),
  speciesName: name,
});

function select(id?: string): void {
  selected = id;
  if (!id) picker.close(); // the picker always works on the selected agent
  lab.select(id);
  panel.select(id);
}

function configure(next: ViewConfig): void {
  config = next;
  sound.on = next.sound;
  lab.configure({ ...next, reducedMotion: next.reducedMotion || reducedMotion.matches });
  panel.refresh();
}

lab.onSelect = select;
lab.onOpen = (id) => host.post({ type: 'focusTerminal', id });
lab.onDex = () => dexView.open(dex);
lab.onSound = (on) => host.post({ type: 'setting', key: 'sound', value: on });
const settings = new SettingsPanel();
lab.onSettings = () => settings.open();
const stats = new StatsPanel();
// sub-agent ids start with their session id
lab.onStats = () => stats.open(selected?.split('/')[0]);
stats.onRequest = () => host.post({ type: 'stats' });
stats.onExport = () => host.post({ type: 'exportStats' });
settings.onChange = (key, value) => host.post({ type: 'setting', key, value });
settings.onOpenEditor = (key) => host.post({ type: 'openSettings', key });
lab.actors.onCue = (cue) => play(cue, performance.now());
lab.actors.onSeen = (agent, species, shiny) => host.post({ type: 'seen', id: agent.id, kind: agent.kind, species: species.id, shiny });
const timeline = new TimelineView((agent) => lab.actors.info(agent.id)?.nickname ?? agent.title);
lab.onTimeline = () => timeline.open();
timeline.onSelect = select;
const editor = new Editor(lab);
lab.onEdit = () => editor.toggle();
editor.onSave = (layout) => host.post({ type: 'layout', layout });
editor.onExport = (layout) => host.post({ type: 'exportLayout', layout });
editor.onImport = () => host.post({ type: 'importLayout' });
stage.append(editor.el);
app.append(stage, panel.el, picker.el, dexView.el, settings.el, timeline.el, stats.el);
const hour = new URLSearchParams(location.search).get('hour');
if (hour !== null && Number.isFinite(Number(hour))) lab.hour = Number(hour);
const sky = new URLSearchParams(location.search).get('sky');
if (sky === 'clear' || sky === 'rain' || sky === 'sun' || sky === 'sand') lab.sky = sky;
if (new URLSearchParams(location.search).has('basement')) lab.toggleBasement(true);
if (new URLSearchParams(location.search).has('timeline')) timeline.open();
reducedMotion.addEventListener('change', () => configure(config));
addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  if (!timeline.el.hidden) timeline.close();
  else if (!stats.el.hidden) stats.close();
  else if (!settings.el.hidden) settings.close();
  else if (!dexView.el.hidden) dexView.close();
  else if (!picker.el.hidden) picker.close();
  else if (!editor.escape()) select(undefined);
});

host.listen((m) => {
  if (m.type === 'agents') {
    lab.update(m.agents, m.now);
    panel.update(m.agents, m.now);
    timeline.update(m.agents, m.now);
    if (selected && !m.agents.some((a) => a.id === selected)) select(undefined);
  } else if (m.type === 'sprite') bank.receive(m);
  else if (m.type === 'config') configure(m.config);
  else if (m.type === 'dex') {
    dex = m.dex;
    dexView.update(dex);
  } else if (m.type === 'layout') editor.load(m.layout);
  else if (m.type === 'settings') settings.update(m.values);
  else if (m.type === 'select') select(m.id);
  else if (m.type === 'stats') stats.update(m.sessions);
});
panel.update([]);
host.post({ type: 'ready' });
