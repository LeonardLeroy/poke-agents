/** Roster entries and deterministic species assignment for agents. */

export interface Species {
  id: number;
  name: string;
  fr: string;
  types: string[];
  gen: number;
  /** Evolution chain id: members of a family share it. */
  chain: number;
  /** 0 for the first stage of a family, +1 per evolution. */
  stage: number;
  legendary?: boolean;
  mythical?: boolean;
  baby?: boolean;
  sprite: boolean;
  shiny: boolean;
  credit: string;
  shinyCredit?: string;
}

/** How sub-agents get their species: a younger stage of the parent's family, any species, or the parent's. */
export type SpeciesMode = 'family' | 'random' | 'parent';

/** One orchestrator in this many is legendary or mythical. */
const RARE_ONE_IN = 48;

export const spriteKey = (s: Species, shiny: boolean): string => String(s.id).padStart(4, '0') + (shiny && s.shiny ? '/0000/0001' : '');

const at = <T>(list: readonly T[], seed: number): T => list[(seed >>> 0) % list.length]!;

function anySpecies(usable: readonly Species[], seed: number): Species {
  const common = usable.filter((s) => !s.legendary && !s.mythical);
  const rare = usable.filter((s) => s.legendary || s.mythical);
  return at(rare.length && seed % RARE_ONE_IN === 0 ? rare : common.length ? common : usable, seed >>> 6);
}

/** Orchestrators are the last stage of a family; sub-agents follow `mode`. */
export function pickSpecies(roster: readonly Species[], seed: number, parent?: Species, mode: SpeciesMode = 'family'): Species | undefined {
  const usable = roster.filter((s) => s.sprite);
  if (!usable.length) return undefined;
  if (parent && mode === 'parent') return parent;
  if (parent && mode === 'family') {
    const family = usable.filter((s) => s.chain === parent.chain);
    const younger = family.filter((s) => s.stage < parent.stage);
    if (!younger.length) return parent;
    const stage = Math.max(...younger.map((s) => s.stage));
    return at(younger.filter((s) => s.stage === stage), seed);
  }
  const base = anySpecies(usable, seed);
  if (parent) return base;
  const family = usable.filter((s) => s.chain === base.chain);
  const top = Math.max(...family.map((s) => s.stage));
  return at(family.filter((s) => s.stage === top), seed >>> 3);
}
