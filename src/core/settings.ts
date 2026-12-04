/**
 * The settings the lab's ⚙ panel shows, with the schema of each, and the check of a value the view sends before
 * the host writes it. `test/settings.test.ts` keeps this table in step with `package.json`.
 */
import { BIOMES } from './biome.ts';

export type Control =
  | { type: 'boolean' }
  | { type: 'enum'; values: readonly (string | number)[] }
  | { type: 'number'; min: number; integer?: true }
  | { type: 'list'; values: readonly (string | number)[] }
  /** Edited in the settings editor only: a list of paths or a map. */
  | { type: 'link' }
  /** Shown as read-only text, edited in the settings editor only: a command run in a shell. */
  | { type: 'text' };

export type Setting = Control & {
  /** Name under `pokeAgents.`. */
  key: string;
  label: string;
  group: 'Sessions' | 'Pokémon' | 'Display';
  hint?: string;
};

export const TYPES = ['normal', 'fire', 'water', 'electric', 'grass', 'ice', 'fighting', 'poison', 'ground', 'flying', 'psychic', 'bug', 'rock', 'ghost', 'dragon', 'dark', 'steel', 'fairy'] as const;

export const SETTINGS: readonly Setting[] = [
  { key: 'scope', label: 'Sessions shown', group: 'Sessions', type: 'enum', values: ['workspace', 'all'] },
  { key: 'activeMinutes', label: 'Hide idle sessions after (minutes)', group: 'Sessions', type: 'number', min: 1 },
  { key: 'launchCommand', label: 'Agent command of the + button', group: 'Sessions', type: 'text', hint: 'From your user settings only.' },
  { key: 'sessionRoots', label: 'Extra session folders', group: 'Sessions', type: 'link' },
  { key: 'notifyWaiting', label: 'Notify when an agent waits', group: 'Sessions', type: 'boolean' },
  { key: 'spawnEffect', label: 'Sub-agents appear', group: 'Pokémon', type: 'enum', values: ['split', 'ball', 'none'] },
  { key: 'speciesMode', label: 'Sub-agent species', group: 'Pokémon', type: 'enum', values: ['family', 'random', 'parent'] },
  { key: 'generations', label: 'Generations', group: 'Pokémon', type: 'list', values: [1, 2, 3, 4, 5, 6, 7, 8, 9], hint: 'None picked: all of them.' },
  { key: 'types', label: 'Types', group: 'Pokémon', type: 'list', values: TYPES, hint: 'None picked: all of them.' },
  { key: 'shinyRate', label: 'Shiny odds, 1 in', group: 'Pokémon', type: 'number', min: 0, integer: true, hint: '0: never shiny.' },
  { key: 'evolution', label: 'Levels and evolution', group: 'Pokémon', type: 'boolean' },
  { key: 'speciesByAgentType', label: 'Species by agent type', group: 'Pokémon', type: 'link' },
  { key: 'showNames', label: 'Names', group: 'Display', type: 'boolean' },
  { key: 'showBubbles', label: 'Activity bubbles', group: 'Display', type: 'boolean' },
  { key: 'showTeamLinks', label: 'Team links', group: 'Display', type: 'boolean' },
  { key: 'sound', label: 'Sound effects', group: 'Display', type: 'boolean' },
  { key: 'reducedMotion', label: 'Reduced motion', group: 'Display', type: 'boolean' },
  { key: 'timeOfDay', label: 'Lighting', group: 'Display', type: 'enum', values: ['clock', 'day', 'night'] },
  { key: 'weather', label: 'Weather', group: 'Display', type: 'boolean' },
  { key: 'speciesNames', label: 'Species names', group: 'Display', type: 'enum', values: ['auto', 'english', 'french'] },
  { key: 'frameRate', label: 'Frames per second', group: 'Display', type: 'enum', values: [30, 60] },
  { key: 'biome', label: 'Scene', group: 'Display', type: 'enum', values: BIOMES, hint: 'Each scene keeps its own layout.' },
];

/** A value for a setting the panel edits, as the host should write it, or undefined when it does not fit. */
export function cleanSetting(key: unknown, value: unknown): unknown {
  const s = SETTINGS.find((s) => s.key === key);
  if (!s) return undefined;
  switch (s.type) {
    case 'boolean':
      return typeof value === 'boolean' ? value : undefined;
    case 'enum':
      return (typeof value === 'string' || typeof value === 'number') && s.values.includes(value) ? value : undefined;
    case 'number':
      if (typeof value !== 'number' || !Number.isFinite(value) || value < s.min) return undefined;
      return s.integer ? Math.round(value) : value;
    case 'list':
      // in the schema's order, each once
      return Array.isArray(value) ? s.values.filter((v) => value.includes(v)) : undefined;
    case 'text': // never from the view: it runs in a shell
    default:
      return undefined;
  }
}
