/** Experience, levels and evolution of the agents' Pokémon. */
import type { Species } from './species.ts';

/** Levels where a Pokémon reaches the next stage of its family. */
export const EVOLVE_AT = [6, 12] as const;

/** One point per tool call, five per finished todo, ten per finished sub-agent. */
export const xpOf = (a: { toolCount: number; todosDone: number; kidsDone: number }): number => a.toolCount + a.todosDone * 5 + a.kidsDone * 10;

/** Level `n` needs `2 × (n − 1)²` experience points, up to level 100. */
export const levelOf = (xp: number): number => Math.min(100, 1 + Math.floor(Math.sqrt(Math.max(0, xp) / 2)));

/** Experience points needed for `level`. */
export const xpFor = (level: number): number => 2 * (level - 1) ** 2;

/**
 * The family member `base` grows into at `level`: stage rank 1 from level 6, rank 2 from
 * level 12, never below `base`. Stages are ranked among the members with a sprite, so a
 * family whose first stage belongs to a later generation still evolves. Babies only rank when
 * `base` is one: a Pikachu becomes Raichu at level 6. Branches are picked by `seed`.
 */
export function evolveTo(roster: readonly Species[], base: Species, level: number, seed: number): Species {
  const family = roster.filter((s) => s.sprite && s.chain === base.chain && (!s.baby || base.baby));
  const stages = [...new Set(family.map((s) => s.stage))].sort((a, b) => a - b);
  const rank = Math.max(stages.indexOf(base.stage), EVOLVE_AT.filter((l) => level >= l).length);
  const stage = stages[Math.min(rank, stages.length - 1)];
  if (stage === undefined || stage <= base.stage) return base;
  const members = family.filter((s) => s.stage === stage);
  return members[(seed >>> 0) % members.length]!;
}
