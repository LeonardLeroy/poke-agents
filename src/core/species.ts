/** Roster entries and deterministic species assignment for agents. */

/** A regional form with its own sprite folder (`sprite/<id>/<key>` in Sprite Collab). */
export interface Form {
  key: string;
  /** Region: `Alola`, `Galar`, `Hisui`, `Paldea`, or a Tauros breed `Paldea Blaze` and `Paldea Aqua`. */
  name: string;
  types: string[];
  shiny: boolean;
  credit: string;
  shinyCredit?: string;
}

export interface Species {
  id: number;
  name: string;
  fr: string;
  es: string;
  types: string[];
  gen: number;
  /** Evolution chain id: members of a family share it. */
  chain: number;
  /** 0 for the first stage of a family, +1 per evolution. */
  stage: number;
  /** Level it evolves at from its previous stage, as in the games (a stone, trade or friendship evolution gets one). */
  evolveAt?: number;
  legendary?: boolean;
  mythical?: boolean;
  baby?: boolean;
  sprite: boolean;
  shiny: boolean;
  credit: string;
  shinyCredit?: string;
  forms?: Form[];
  /** Set on a species seen in one of its forms, see `withForm`. */
  form?: string;
  /** Sprite Collab folder drawn for a species whose own folder is empty: a complete alternate form. */
  base?: string;
}

/** How sub-agents get their species: a younger stage of the parent's family, any species, or the parent's. */
export type SpeciesMode = 'family' | 'random' | 'parent';

/** Sparks hop, embers and glows rise, drops fall, leaves and dust drift. */
export type Fx = 'spark' | 'ember' | 'glow' | 'drop' | 'leaf' | 'dust';

/**
 * Type affinities: the particles a Pokémon gives off while it works, in colors of the lab
 * palette, and the furniture it likes to work next to when several workstations are free.
 */
export const TYPE_FX: Record<string, { fx: Fx; colors: readonly string[]; near?: string }> = {
  normal: { fx: 'dust', colors: ['#c7d0e0', '#e4e9f2'] },
  fire: { fx: 'ember', colors: ['#ff8475', '#ffcf4d', '#fff1a6'], near: 'Coffee corner' },
  water: { fx: 'drop', colors: ['#559ce6', '#a1d2ff'], near: 'Water cooler' },
  electric: { fx: 'spark', colors: ['#fff1a6', '#ffcf4d', '#ffffff'], near: 'Server rack' },
  grass: { fx: 'leaf', colors: ['#76c256', '#b4e27a'], near: 'Reading table' },
  ice: { fx: 'drop', colors: ['#ffffff', '#c0fff0'], near: 'Water cooler' },
  fighting: { fx: 'dust', colors: ['#da4545', '#c7d0e0'], near: 'Workbench' },
  poison: { fx: 'glow', colors: ['#ad6dd4', '#7743a6'] },
  ground: { fx: 'dust', colors: ['#b47b45', '#d6a26a'] },
  flying: { fx: 'leaf', colors: ['#ffffff', '#c7d0e0'], near: 'Radio station' },
  psychic: { fx: 'glow', colors: ['#ff8cc6', '#ffc2e0'], near: 'Map table' },
  bug: { fx: 'leaf', colors: ['#b4e27a', '#ffcf4d'], near: 'Reading table' },
  rock: { fx: 'dust', colors: ['#949fb6', '#c6cedc'] },
  ghost: { fx: 'glow', colors: ['#ad6dd4', '#4a2870'], near: 'Library' },
  dragon: { fx: 'ember', colors: ['#ad6dd4', '#559ce6', '#ff8475'], near: 'Teleporter' },
  dark: { fx: 'dust', colors: ['#3a3352', '#7d88a3'] },
  steel: { fx: 'spark', colors: ['#eef2f8', '#a1d2ff'], near: 'Workbench' },
  fairy: { fx: 'glow', colors: ['#ffc2e0', '#ffffff'], near: 'Meditation corner' },
};

/** One orchestrator in this many is legendary or mythical. */
const RARE_ONE_IN = 48;

/** Night creatures on top of the ghost and dark types: moon fairies, bats, moths, cats, dream eaters, owls, spiders, fireflies, desert cacti, the moon rock, crickets, the moon swan and glowing mushrooms. */
const NIGHT_OWLS = new Set([35, 36, 41, 42, 48, 49, 52, 53, 96, 97, 163, 164, 167, 168, 169, 173, 313, 314, 331, 337, 401, 402, 431, 432, 488, 517, 518, 527, 528, 595, 596, 714, 715, 722, 723, 755, 756, 872, 873]);

/** Species awake at night: they leave the cushions while the others doze. */
export const nocturnal = (s: Species): boolean => NIGHT_OWLS.has(s.id) || s.types.includes('ghost') || s.types.includes('dark');

/** Sprite folder: `0025`, `0025/0000/0001` shiny, `0019/0001` for a form and `0019/0001/0001` for its shiny. */
export function spriteKey(s: Species, shiny: boolean): string {
  const folder = s.form ?? s.base;
  return String(s.id).padStart(4, '0') + (folder ? `/${folder}` : '') + (shiny && s.shiny ? (folder ? '/0001' : '/0000/0001') : '');
}

const formed = new WeakMap<Species, Map<string, Species>>();

/** The species in one of its forms, with the form's types, shiny sprite and credits; the species itself for no or an unknown form. Same object every time. */
export function withForm(s: Species, form?: string): Species {
  const f = form === undefined ? undefined : s.forms?.find((x) => x.key === form);
  if (!f) return s;
  const known = formed.get(s) ?? new Map<string, Species>();
  formed.set(s, known);
  let out = known.get(f.key);
  if (!out) {
    out = { ...s, form: f.key, types: f.types, shiny: f.shiny, credit: f.credit, shinyCredit: f.shinyCredit };
    known.set(f.key, out);
  }
  return out;
}

const at = <T>(list: readonly T[], seed: number): T => list[(seed >>> 0) % list.length]!;

function anySpecies(usable: readonly Species[], seed: number): Species {
  const common = usable.filter((s) => !s.legendary && !s.mythical);
  const rare = usable.filter((s) => s.legendary || s.mythical);
  return at(rare.length && seed % RARE_ONE_IN === 0 ? rare : common.length ? common : usable, seed >>> 6);
}

/** The roster limited to `gens`; the whole roster when no generation is set or none of them is in it. */
export function ofGenerations(roster: readonly Species[], gens: readonly number[]): readonly Species[] {
  const pool = roster.filter((s) => gens.includes(s.gen));
  return pool.length ? pool : roster;
}

/** The roster limited to Pokémon with any of `types`; the whole roster when no type is set or none of them is in it. */
export function ofTypes(roster: readonly Species[], types: readonly string[]): readonly Species[] {
  const pool = roster.filter((s) => s.types.some((t) => types.includes(t)));
  return pool.length ? pool : roster;
}

/**
 * Orchestrators are the last stage of a family, or its first with `first` (they evolve later); sub-agents follow `mode`.
 * Babies are kept for `nested` sub-agents, the sub-agents of sub-agents: in family mode they get the first stage of
 * their family, a baby when it has one, where direct sub-agents step down a single stage.
 */
export function pickSpecies(roster: readonly Species[], seed: number, parent?: Species, mode: SpeciesMode = 'family', first = false, nested = false): Species | undefined {
  const usable = roster.filter((s) => s.sprite && (nested || !s.baby));
  if (!usable.length) return undefined;
  if (parent && mode === 'parent') return parent;
  if (parent && mode === 'family') {
    const family = usable.filter((s) => s.chain === parent.chain);
    const younger = family.filter((s) => s.stage < parent.stage);
    if (!younger.length) return parent;
    const stages = younger.map((s) => s.stage);
    const stage = nested ? Math.min(...stages) : Math.max(...stages);
    return at(younger.filter((s) => s.stage === stage), seed);
  }
  const base = anySpecies(usable, seed);
  if (parent) return base;
  const family = usable.filter((s) => s.chain === base.chain);
  const stages = family.map((s) => s.stage);
  const stage = first ? Math.min(...stages) : Math.max(...stages);
  return at(family.filter((s) => s.stage === stage), seed >>> 3);
}

/** Lowercase, no accents, letters and digits only (gender signs kept for the Nidoran pair). */
export const fold = (s: string): string =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9♀♂]/g, '');

/** Species by Pokédex number or by English or French name, ignoring case, accents and punctuation. */
export function findSpecies(roster: readonly Species[], query: string | number): Species | undefined {
  const text = String(query).trim().replace(/^#/, '');
  if (/^\d+$/.test(text)) return roster.find((s) => s.id === Number(text));
  const q = fold(text);
  return q ? roster.find((s) => fold(s.name) === q || fold(s.fr) === q || fold(s.es) === q) : undefined;
}

/** Picker search: a number matches by prefix, text matches either name. */
export function matchSpecies(s: Species, query: string): boolean {
  const text = query.trim().replace(/^#/, '');
  if (/^\d+$/.test(text)) return String(s.id).startsWith(String(Number(text)));
  const q = fold(text);
  return !q || fold(s.name).includes(q) || fold(s.fr).includes(q) || fold(s.es).includes(q);
}
