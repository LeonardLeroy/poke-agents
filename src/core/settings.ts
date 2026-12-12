/**
 * The settings the lab's ⚙ panel shows, with the schema of each, and the check of a value the view sends before
 * the host writes it. `test/settings.test.ts` keeps this table in step with `package.json`.
 */

export type Control =
  | { type: 'boolean' }
  | { type: 'enum'; values: readonly (string | number)[] }
  /** With presets, a menu of them, then 0 as never, then a custom value. */
  | { type: 'number'; min: number; integer?: true; presets?: readonly number[] }
  | { type: 'list'; values: readonly (string | number)[] }
  /** A list of paths or a map, edited as one line of text in an input box of the host. */
  | { type: 'link' }
  /** A command run in a shell: the view never sends it, the host asks for it in an input box. */
  | { type: 'text' }
  /** A Pokémon picked in the species picker, none for a random one. */
  | { type: 'species' };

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
  { key: 'activeMinutes', label: 'Hide idle sessions after', group: 'Sessions', type: 'number', min: 0, presets: [5, 10, 20, 30, 60] },
  { key: 'launchCommand', label: 'Agent command of the + button', group: 'Sessions', type: 'text', hint: 'From your user settings only.' },
  { key: 'sessionRoots', label: 'Extra session folders', group: 'Sessions', type: 'link' },
  { key: 'showToolSessions', label: 'Sessions other tools run', group: 'Sessions', type: 'boolean', hint: 'Background sessions of plugins and scripts, which nobody talks to.' },
  { key: 'notifyWaiting', label: 'Notify when an agent waits', group: 'Sessions', type: 'boolean' },
  { key: 'spawnEffect', label: 'Sub-agents appear', group: 'Pokémon', type: 'enum', values: ['split', 'ball', 'none'] },
  { key: 'defaultPokemon', label: 'Pokémon of new sessions', group: 'Pokémon', type: 'species', hint: 'None picked: a random one for each session.' },
  { key: 'speciesMode', label: 'Sub-agent species', group: 'Pokémon', type: 'enum', values: ['family', 'random', 'parent'] },
  { key: 'generations', label: 'Generations', group: 'Pokémon', type: 'list', values: [1, 2, 3, 4, 5, 6, 7, 8, 9], hint: 'None picked: all of them.' },
  { key: 'types', label: 'Types', group: 'Pokémon', type: 'list', values: TYPES, hint: 'None picked: all of them.' },
  { key: 'shinyRate', label: 'Shiny odds, 1 in', group: 'Pokémon', type: 'number', min: 0, integer: true, hint: '0: never shiny.' },
  { key: 'evolution', label: 'Levels and evolution', group: 'Pokémon', type: 'boolean' },
  { key: 'speciesByAgentType', label: 'Species by agent type', group: 'Pokémon', type: 'link' },
  { key: 'showNames', label: 'Names', group: 'Display', type: 'boolean' },
  { key: 'showBubbles', label: 'Activity bubbles', group: 'Display', type: 'boolean' },
  { key: 'showTeamLinks', label: 'Team links', group: 'Display', type: 'boolean' },
  { key: 'reducedMotion', label: 'Reduced motion', group: 'Display', type: 'boolean' },
  { key: 'timeOfDay', label: 'Lighting', group: 'Display', type: 'enum', values: ['clock', 'day', 'night'] },
  { key: 'weather', label: 'Weather', group: 'Display', type: 'boolean' },
  { key: 'language', label: 'Language', group: 'Display', type: 'enum', values: ['auto', 'english', 'french', 'spanish', 'korean'] },
  { key: 'frameRate', label: 'Frames per second', group: 'Display', type: 'enum', values: [30, 60] },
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
    case 'species':
      return value && typeof value === 'object' && !Array.isArray(value) ? (cleanPokemon(value, false) ?? {}) : undefined;
    case 'text': // never from the view: it runs in a shell
    default:
      return undefined;
  }
}

/** A Pokémon picked for new sessions. */
export interface PickedPokemon {
  /** Pokédex number, or a name when written by hand in the settings. */
  species: number | string;
  shiny?: boolean;
  /** Sprite Collab form folder, `0001`. */
  form?: string;
}

/** The `defaultPokemon` setting, or undefined for a random one; a name is only allowed when `names` is set. */
export function cleanPokemon(value: unknown, names = true): PickedPokemon | undefined {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return undefined;
  const { species, shiny, form } = value as Record<string, unknown>;
  const ok = (Number.isInteger(species) && (species as number) > 0) || (names && typeof species === 'string' && species.trim() !== '');
  if (!ok) return undefined;
  const out: PickedPokemon = { species: typeof species === 'string' ? species.trim() : (species as number) };
  if (typeof shiny === 'boolean') out.shiny = shiny;
  if (typeof form === 'string' && /^\d{4}$/.test(form)) out.form = form;
  return out;
}

/** Commands the ⚙ panel runs, under `pokeAgents.`: each asks before it changes anything. */
export const TOOLS = [
  { command: 'prefetchSprites', label: 'Download sprites for offline use' },
  { command: 'clearSpriteCache', label: 'Clear the sprite cache' },
  { command: 'resetCustomizations', label: 'Reset customizations' },
  { command: 'resetPokedex', label: 'Reset the Pokédex' },
  { command: 'resetLayout', label: 'Reset the lab layout' },
  { command: 'installHooks', label: 'Install agent CLI hooks' },
  { command: 'removeHooks', label: 'Remove agent CLI hooks' },
] as const;

/** A link or text setting as one line: folders split by `;`, species by agent type as `type = species` pairs split by `,`. */
export function settingText(key: string, value: unknown): string {
  if (key === 'sessionRoots') return Array.isArray(value) ? value.filter((v) => typeof v === 'string').join('; ') : '';
  if (key === 'speciesByAgentType') {
    const pairs = value && typeof value === 'object' && !Array.isArray(value) ? Object.entries(value) : [];
    return pairs.filter(([, v]) => typeof v === 'string' || typeof v === 'number').map(([k, v]) => `${k} = ${v}`).join(', ');
  }
  return typeof value === 'string' ? value : '';
}

/** The value of a link setting from its line of text, or undefined when the line does not fit. */
export function parseSettingText(key: string, text: string): unknown {
  const parts = (sep: string) => text.split(sep).map((p) => p.trim()).filter(Boolean);
  if (key === 'sessionRoots') return parts(';');
  if (key === 'speciesByAgentType') {
    const out: Record<string, string | number> = {};
    for (const pair of parts(',')) {
      const at = pair.indexOf('=');
      const [type, species] = [pair.slice(0, at).trim(), pair.slice(at + 1).trim()];
      if (at < 0 || !type || !species) return undefined;
      out[type] = /^\d+$/.test(species) ? Number(species) : species;
    }
    return out;
  }
  return undefined;
}
