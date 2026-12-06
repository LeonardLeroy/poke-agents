/** Pokédex: the species met in the lab and how many sessions and sub-agents used them. */
import type { Species } from './species.ts';

export interface DexEntry {
  /** When the species first showed up, epoch ms. */
  first: number;
  sessions: number;
  agents: number;
  shiny?: true;
}

/** Keyed by Pokédex number. */
export type Dex = Record<string, DexEntry>;

/** A Pokémon shown for an agent, as the webview reports it. */
export interface Sighting {
  id: string;
  kind: 'orchestrator' | 'subagent';
  species: number;
  shiny: boolean;
}

/** Agent and species pairs already counted; the oldest are forgotten past this many. */
export const MAX_COUNTED = 500;

/**
 * Counts a sighting once per agent and species, so an evolving agent adds its new form too.
 * Undefined when nothing changes or the sighting is malformed.
 */
export function recordSeen(dex: Dex, counted: readonly string[], s: Sighting, now: number): { dex: Dex; counted: string[] } | undefined {
  if (!s || typeof s.id !== 'string' || !Number.isInteger(s.species) || s.species <= 0) return undefined;
  const key = `${s.id}#${s.species}`;
  const fresh = !counted.includes(key);
  const old = dex[s.species];
  const shiny = s.shiny === true && !old?.shiny;
  if (!fresh && !shiny) return undefined;
  const entry: DexEntry = { ...(old ?? { first: now, sessions: 0, agents: 0 }) };
  if (fresh) entry[s.kind === 'orchestrator' ? 'sessions' : 'agents']++;
  if (shiny) entry.shiny = true;
  return { dex: { ...dex, [s.species]: entry }, counted: fresh ? [...counted, key].slice(-MAX_COUNTED) : [...counted] };
}

/** Species seen in each generation of the roster, out of all of them; `undrawn` have no sprite yet and cannot be met. */
export function perGen(dex: Dex, roster: readonly Species[]): { gen: number; seen: number; total: number; undrawn: number }[] {
  const gens = [...new Set(roster.map((s) => s.gen))].sort((a, b) => a - b);
  return gens.map((gen) => {
    const all = roster.filter((s) => s.gen === gen);
    return { gen, seen: all.filter((s) => dex[s.id]).length, total: all.length, undrawn: all.filter((s) => !s.sprite).length };
  });
}
