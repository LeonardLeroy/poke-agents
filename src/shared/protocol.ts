/** Types shared by the extension host and the webview. */
import type { SpriteInfo } from '../core/animdata.ts';
import type { Lang } from '../core/i18n.ts';
import type { Biome } from '../core/biome.ts';
import type { SeasonChoice } from '../core/season.ts';
import type { Layout } from '../core/layout.ts';
import type { LiveItem } from '../core/live.ts';
import type { Dex, Sighting } from '../core/pokedex.ts';
import type { SpeciesMode } from '../core/species.ts';
import type { PickedPokemon } from '../core/settings.ts';
import type { SessionStats } from '../core/stats.ts';

export type Activity =
  | 'idle'
  | 'sleeping'
  | 'thinking'
  | 'reading'
  | 'writing'
  | 'running'
  | 'searching'
  | 'browsing'
  | 'planning'
  | 'delegating'
  | 'waiting'
  | 'tooling'
  | 'done';

export interface Todo {
  text: string;
  status: 'pending' | 'in_progress' | 'completed';
}

export interface FileTouch {
  path: string;
  write: boolean;
  t: number;
}

export interface Action {
  tool: string;
  detail: string;
  activity: Activity;
  t: number;
  ms?: number;
  error?: boolean;
}

/** A command left running in the background, or a monitor watching one; it runs in the basement. */
export interface BgTask {
  id: string;
  /** What it does: its description, else the first line of its command. */
  label: string;
  kind: 'shell' | 'monitor';
  startedAt: number;
  /** Ended, stopped or failed; ended tasks linger a little while before they leave. */
  endedAt?: number;
  failed?: boolean;
}

export interface AgentView {
  /** Session id for orchestrators, `<session>/<spawning tool id>` for sub-agents. */
  id: string;
  sessionId: string;
  parentId?: string;
  depth: number;
  kind: 'orchestrator' | 'subagent';
  agentType?: string;
  title: string;
  task?: string;
  activity: Activity;
  tool?: string;
  detail?: string;
  /** A permission-prone tool has been pending long enough to suspect a prompt. */
  maybeWaiting: boolean;
  /** What the agent asks, while a hook says it waits for the user. */
  question?: string;
  lastErrorAt?: number;
  turnEndedAt?: number;
  todos: Todo[];
  files: FileTouch[];
  history: Action[];
  tokens: { output: number; context: number };
  model?: string;
  cwd?: string;
  branch?: string;
  startedAt: number;
  lastEventAt: number;
  toolCount: number;
  errorCount: number;
  /** Tool calls by tool name. */
  toolsUsed: Record<string, number>;
  /** Time spent per activity, from the gaps between transcript events. */
  activityMs: Partial<Record<Activity, number>>;
  /** Experience from tool calls, finished todos and finished sub-agents; it never goes down. */
  xp: number;
  level: number;
  doneAt?: number;
  /** Background tasks still running, then those ended lately. */
  tasks: BgTask[];
  /** Last time the agent started, checked or stopped a background task. */
  bgAt?: number;
}

export type SpawnEffect = 'split' | 'ball' | 'none';

/** What a user picked for one agent; kept across reloads by the host. */
export interface Override {
  species?: number;
  shiny?: boolean;
  nickname?: string;
  /** Sprite Collab form folder of the species, `0001`; an unknown one shows the usual form. */
  form?: string;
  /** Level its evolution was stopped at: it keeps the stage it had then and still levels up. */
  stopAt?: number;
  /** Level the agent had when its species was picked: the Pokémon evolves with the levels gained since. */
  pickedAt?: number;
}

export const NICKNAME_MAX = 24;

export interface ViewConfig {
  spawnEffect: SpawnEffect;
  speciesMode: SpeciesMode;
  /** One agent in this many is shiny, 0 for never. */
  shinyRate: number;
  /** Species name or number per agent type, `orchestrator` for top-level agents. */
  typeSpecies: Record<string, string>;
  /** Pokémon of every new session; none for a random one. */
  defaultPokemon?: PickedPokemon;
  /** Generations automatic picks come from, every one when empty. */
  generations: number[];
  /** Types automatic picks come from, a Pokémon with any of them; every one when empty. */
  types: string[];
  names: boolean;
  bubbles: boolean;
  links: boolean;
  reducedMotion: boolean;
  timeOfDay: 'clock' | 'day' | 'night';
  /** Rain, sunshine or a sandstorm in the windows, from the workload. */
  weather: boolean;
  language: Lang;
  /** Levels are shown and automatic picks start at the first stage, then evolve. */
  evolution: boolean;
  /** Frames per second of the lab while it is on screen. */
  frameRate: 30 | 60;
  /** Keyed by agent id. */
  overrides: Record<string, Override>;
}

export const DEFAULT_CONFIG: ViewConfig = {
  spawnEffect: 'split',
  speciesMode: 'family',
  shinyRate: 32,
  typeSpecies: {},
  generations: [],
  types: [],
  names: true,
  bubbles: true,
  links: true,
  reducedMotion: false,
  timeOfDay: 'clock',
  weather: true,
  language: 'en',
  evolution: true,
  frameRate: 30,
  overrides: {},
};

/** Keeps the known fields with the right types; undefined when nothing is left. */
/** The choices an agent made under another of its ids, the latest saved, when it has none under its own id. */
export function inheritedOverride(overrides: Record<string, Override>, id: string, formerIds: readonly string[]): Override | undefined {
  if (overrides[id]) return undefined;
  const former = new Set(formerIds);
  // saving puts an override last
  const key = Object.keys(overrides).findLast((k) => former.has(k));
  return key === undefined ? undefined : overrides[key];
}

export function cleanOverride(o: unknown): Override | undefined {
  if (!o || typeof o !== 'object') return undefined;
  const { species, shiny, nickname, form, stopAt, pickedAt } = o as Record<string, unknown>;
  const out: Override = {};
  if (Number.isInteger(species) && (species as number) > 0) out.species = species as number;
  if (typeof shiny === 'boolean') out.shiny = shiny;
  if (typeof nickname === 'string' && nickname.trim()) out.nickname = nickname.trim().slice(0, NICKNAME_MAX);
  if (Number.isInteger(stopAt) && (stopAt as number) >= 1 && (stopAt as number) <= 100) out.stopAt = stopAt as number;
  if (out.species && Number.isInteger(pickedAt) && (pickedAt as number) >= 1 && (pickedAt as number) <= 100) out.pickedAt = pickedAt as number;
  if (out.species && typeof form === 'string' && /^\d{4}$/.test(form)) out.form = form;
  return Object.keys(out).length ? out : undefined;
}

/** Sprite folder `key` is `0025`, `0025/0000/0001` (shiny), `0019/0001` (form) or `0019/0001/0001`; `base` is its URL in the webview. */
export type SpriteMessage = { type: 'sprite'; key: string; base?: string; info?: SpriteInfo; error?: string };

export type HostMessage =
  | { type: 'agents'; agents: AgentView[]; now: number }
  | { type: 'config'; config: ViewConfig }
  | { type: 'dex'; dex: Dex }
  | SpriteMessage
  /** The biome and its saved layout; none is the biome's default one. The season is the same in every biome. */
  | { type: 'layout'; layout?: Layout; biome: Biome; season: SeasonChoice }
  /** Current values of the settings the ⚙ panel shows, by key under `pokeAgents.`. */
  | { type: 'settings'; values: Record<string, unknown> }
  /** Selects an agent, as clicking it would; sent from the waiting notification. */
  | { type: 'select'; id: string }
  /** Statistics of every session, answering a `stats` request. */
  | { type: 'stats'; sessions: SessionStats[] };

export type ViewMessage =
  | { type: 'ready' }
  /** Moves the lab to an editor tab, or back to the panel. */
  | { type: 'move' }
  /** Writes a setting from the ⚙ panel; the host checks the value first. */
  | { type: 'setting'; key: string; value: unknown }
  /** Asks the host to edit a link or text setting in an input box. */
  | { type: 'editSetting'; key: string }
  /** Runs one of the commands of the ⚙ panel's tools. */
  | { type: 'runTool'; command: string }
  | { type: 'open'; path: string }
  | { type: 'sprite'; key: string }
  /** Replaces the agent's override; none clears it. */
  | { type: 'override'; id: string; override?: Override }
  /** Asks the host for a nickname, then saves it. */
  | { type: 'rename'; id: string; title: string }
  /** A Pokémon shown for an agent, for the Pokédex. */
  | ({ type: 'seen' } & Sighting)
  /** Saves the layout of the biome shown; none goes back to its default one. */
  | { type: 'layout'; layout?: Layout }
  /** Shows another scene, with its own saved layout. */
  | { type: 'biome'; biome: Biome }
  | { type: 'season'; season: SeasonChoice }
  /** Asks where to write the layout as JSON. */
  | { type: 'exportLayout'; layout: Layout }
  /** Asks for a JSON file, then saves the layout in it when it is usable. */
  | { type: 'importLayout' }
  /** Starts an agent in a new terminal with the user's launch command; its session gets this species, automatic when none. */
  | { type: 'launch'; species?: number; shiny?: boolean; form?: string }
  /** Shows the terminal the agent's session was launched in, if the lab launched it. */
  | { type: 'focusTerminal'; id: string }
  /** Asks for the statistics of every session. */
  | { type: 'stats' }
  /** Asks where to write the statistics of every session as JSON. */
  | { type: 'exportStats' }
  /** Opens the live view of an agent, shown as `name` with the sprite of folder `key`. */
  | { type: 'watch'; id: string; name: string; key?: string; level?: number }
  /** The watched agent's Pokémon changed (species, shiny, nickname, evolution, level): the live view shows it, if still open. */
  | { type: 'look'; id: string; name: string; key?: string; level?: number };

/** The agent a live view follows, as its header shows it. */
export interface LiveAgent {
  id: string;
  name: string;
  /** Sprite folder of its Pokémon. */
  key?: string;
  level?: number;
  /** Activity label key, see `ACTIVITY_LABEL`. */
  activity: AgentView['activity'];
  maybeWaiting: boolean;
  tool?: string;
  detail?: string;
  /** Its session left the lab. */
  gone?: boolean;
}

export type LiveHostMessage =
  | { type: 'agent'; agent: LiveAgent }
  /** Items added or changed, matched by id; `reset` replaces the whole list. */
  | { type: 'items'; items: LiveItem[]; reset?: boolean }
  | SpriteMessage;

export type LiveViewMessage =
  | { type: 'ready' }
  | { type: 'sprite'; key: string }
  /** Opens a file of the agent, at a line when given. */
  | { type: 'open'; path: string; line?: number }
  /** Opens a web page the agent searched or read. */
  | { type: 'url'; url: string };
