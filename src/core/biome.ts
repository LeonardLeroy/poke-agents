/**
 * The scenes the lab can be: the lab itself, a forest camp, a beach, a cave and a snowy lodge. Each has its own
 * default layout, with the same workstations as the lab so Pokémon find every activity, and its own saved layout.
 */
import { DEFAULT_LAYOUT, type Layout } from './layout.ts';

export const BIOMES = ['lab', 'forest', 'beach', 'cave', 'snow'] as const;
export type Biome = (typeof BIOMES)[number];

/** The scene of a stored or posted value; anything unknown is the lab. */
export const cleanBiome = (value: unknown): Biome => (BIOMES.includes(value as Biome) ? (value as Biome) : 'lab');

/** Where a biome's custom layout is saved: the lab keeps the key layouts always had. */
export const layoutKey = (biome: Biome): string => (biome === 'lab' ? 'layout' : `layout.${biome}`);

const fill = (row: (c: number) => string): string[] => DEFAULT_LAYOUT.floor.map((line) => line.split('').map((_, c) => row(c)).join(''));

/** The lab's furniture on each biome's ground: grass with a log deck, sand, rock, the lodge's planks and rug. */
const FLOORS: Record<Biome, string[]> = {
  lab: DEFAULT_LAYOUT.floor,
  forest: fill((c) => (c >= 10 && c < 20 ? 'w' : 'g')),
  beach: fill(() => 's'),
  cave: fill(() => 'r'),
  snow: fill((c) => (c < 10 ? 'c' : 'w')),
};

export function defaultLayout(biome: Biome): Layout {
  return biome === 'lab' ? DEFAULT_LAYOUT : { ...DEFAULT_LAYOUT, floor: FLOORS[biome] };
}
