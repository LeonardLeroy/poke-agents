import assert from 'node:assert/strict';
import { test } from 'node:test';
import { type Dex, MAX_COUNTED, perGen, recordSeen, type Sighting } from '../src/core/pokedex.ts';
import type { Species } from '../src/core/species.ts';

const T = 1_700_000_000_000;
const see = (id: string, species: number, kind: Sighting['kind'] = 'orchestrator', shiny = false): Sighting => ({ id, kind, species, shiny });

test('sightings count once per agent and species', () => {
  let state = { dex: {} as Dex, counted: [] as string[] };
  const apply = (s: Sighting, t = T) => {
    const next = recordSeen(state.dex, state.counted, s, t);
    if (next) state = next;
    return next !== undefined;
  };
  assert.equal(apply(see('s1', 46)), true);
  assert.equal(apply(see('s1', 46), T + 5), false, 'the same agent again changes nothing');
  assert.equal(apply(see('s1/a', 46, 'subagent')), true);
  assert.equal(apply(see('s1', 47)), true, 'an evolved form is a new sighting');
  assert.equal(apply(see('s1', 46, 'orchestrator', true)), true, 'a shiny sets the flag');
  assert.equal(apply(see('s2', 46, 'orchestrator', true), T + 9), true);
  assert.deepEqual(state.dex[46], { first: T, sessions: 2, agents: 1, shiny: true });
  assert.deepEqual(state.dex[47], { first: T, sessions: 1, agents: 0 });
});

test('malformed sightings are ignored and the counted list is capped', () => {
  assert.equal(recordSeen({}, [], see('s1', 0), T), undefined);
  assert.equal(recordSeen({}, [], see('s1', 2.5), T), undefined);
  assert.equal(recordSeen({}, [], { species: 25 } as unknown as Sighting, T), undefined);
  const full = Array.from({ length: MAX_COUNTED }, (_, i) => `old${i}#1`);
  const next = recordSeen({}, full, see('s1', 25), T)!;
  assert.equal(next.counted.length, MAX_COUNTED);
  assert.equal(next.counted.at(-1), 's1#25');
  assert.equal(next.counted[0], 'old1#1');
});

test('generation III is counted as its own generation', () => {
  const sp = (id: number, gen: number, sprite = true) => ({ id, gen, sprite }) as Species;
  const dex: Dex = { 252: { first: T, sessions: 1, agents: 0 } };
  assert.deepEqual(perGen(dex, [sp(1, 1), sp(152, 2), sp(252, 3), sp(253, 3)]).at(-1), { gen: 3, seen: 1, total: 2, undrawn: 0 });
});

test('generations count the species met', () => {
  const sp = (id: number, gen: number, sprite = true) => ({ id, gen, sprite }) as Species;
  const roster = [sp(1, 1), sp(2, 1), sp(152, 2), sp(3, 1)];
  const dex: Dex = { 1: { first: T, sessions: 1, agents: 0 }, 152: { first: T, sessions: 0, agents: 2 } };
  assert.deepEqual(perGen(dex, roster), [{ gen: 1, seen: 1, total: 3, undrawn: 0 }, { gen: 2, seen: 1, total: 1, undrawn: 0 }]);
});

test('a species without a sprite counts in the total and as not drawn yet', () => {
  const sp = (id: number, gen: number, sprite = true) => ({ id, gen, sprite }) as Species;
  const dex: Dex = { 522: { first: T, sessions: 1, agents: 0 } };
  assert.deepEqual(perGen(dex, [sp(522, 5), sp(523, 5, false)]), [{ gen: 5, seen: 1, total: 2, undrawn: 1 }]);
});

test('the shipped roster counts every species of generation V', async () => {
  const { species } = (await import('../data/pokedex.json', { with: { type: 'json' } })).default as { species: Species[] };
  const v = perGen({}, species).find((g) => g.gen === 5)!;
  assert.equal(v.total, 156);
  assert.equal(v.undrawn, species.filter((s) => s.gen === 5 && !s.sprite).length);
});
