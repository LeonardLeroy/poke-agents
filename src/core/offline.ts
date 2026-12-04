/** Offline sprite packs: which folders to download, a small download pool and cache sizes. */
import { type Species, spriteKey, withForm } from './species.ts';

/** Every sprite folder of `gens` (all when empty): normal and shiny, regional forms included. */
export function spriteKeys(roster: readonly Species[], gens: readonly number[]): string[] {
  const keys: string[] = [];
  for (const s of roster) {
    if (!s.sprite || (gens.length && !gens.includes(s.gen))) continue;
    for (const v of [s, ...(s.forms ?? []).map((f) => withForm(s, f.key))]) {
      keys.push(spriteKey(v, false));
      if (v.shiny) keys.push(spriteKey(v, true));
    }
  }
  return keys;
}

/** Runs `fn` on every item, at most `limit` at a time, until `stop` says so. `fn` must not throw. */
export async function eachLimit<T>(items: readonly T[], limit: number, fn: (item: T) => Promise<void>, stop = () => false): Promise<void> {
  let next = 0;
  const worker = async () => {
    while (next < items.length && !stop()) await fn(items[next++]!);
  };
  await Promise.all(Array.from({ length: Math.max(1, Math.min(limit, items.length)) }, worker));
}

/** `512 B`, `1.5 kB`, `12.3 MB` in the given locale. */
export function formatBytes(bytes: number, locale = 'en'): string {
  const units = ['byte', 'kilobyte', 'megabyte', 'gigabyte'] as const;
  let i = 0;
  let n = Math.max(0, bytes);
  while (n >= 1000 && i < units.length - 1) {
    n /= 1000;
    i++;
  }
  return new Intl.NumberFormat(locale, { style: 'unit', unit: units[i], unitDisplay: 'short', maximumFractionDigits: 1 }).format(n);
}
