/** Experience, levels and evolution of the agents' Pokémon. */
import type { Species } from './species.ts';

/** Level of an evolution the roster gives none. */
export const DEFAULT_EVOLVE_AT = 20;

/** One point per tool call, five per finished todo, ten per finished sub-agent. */
export const xpOf = (a: { toolCount: number; todosDone: number; kidsDone: number }): number => a.toolCount + a.todosDone * 5 + a.kidsDone * 10;

/** Level `n` needs `(n − 1)² / 2` experience points rounded up, up to level 100: about 110 tool calls for level 16, 610 for 36. */
export const levelOf = (xp: number): number => Math.min(100, 1 + Math.floor(Math.sqrt(2 * Math.max(0, xp))));

/** Experience points needed for `level`. */
export const xpFor = (level: number): number => Math.ceil((level - 1) ** 2 / 2);

/**
 * The family member `base` grows into at `level`: each next stage once `level` reaches the level that stage evolves
 * at in the games, never below `base`. Stages without a sprite are skipped, so a family whose first stage belongs to
 * a later generation still evolves. Babies only count when `base` is one. Branches are picked by `seed`.
 * A Pokémon picked at level `after` grows one stage per level gained since: the k-th stage also waits for `after + k`.
 */
export function evolveTo(roster: readonly Species[], base: Species, level: number, seed: number, after = 0): Species {
  const family = roster.filter((s) => s.sprite && s.chain === base.chain && (!s.baby || base.baby));
  const stages = [...new Set(family.map((s) => s.stage))].filter((stage) => stage > base.stage).sort((a, b) => a - b);
  let current = base;
  for (const [k, stage] of stages.entries()) {
    const members = family.filter((s) => s.stage === stage);
    const next = members[(seed >>> 0) % members.length]!;
    if (level < Math.max(next.evolveAt ?? DEFAULT_EVOLVE_AT, after + k + 1)) break;
    current = next;
  }
  return current;
}
