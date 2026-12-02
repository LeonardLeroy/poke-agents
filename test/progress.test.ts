import assert from 'node:assert/strict';
import { test } from 'node:test';
import { evolveTo, levelOf, xpFor, xpOf } from '../src/core/progress.ts';
import type { Species } from '../src/core/species.ts';

const sp = (id: number, chain: number, stage: number, extra: Partial<Species> = {}): Species => ({
  id, name: `S${id}`, fr: `S${id}`, types: [], gen: 1, chain, stage, sprite: true, shiny: true, credit: 'A', ...extra,
});
const roster = [
  sp(1, 1, 0), sp(2, 1, 1), sp(3, 1, 2),
  sp(133, 67, 0), sp(134, 67, 1), sp(135, 67, 1), sp(136, 67, 1),
  sp(143, 72, 0),
  // the first stage of this family has no sprite
  sp(172, 10, 0, { sprite: false }), sp(25, 10, 1), sp(26, 10, 2),
];
const evolve = (id: number, level: number, seed = 0) => evolveTo(roster, roster.find((s) => s.id === id)!, level, seed).id;

test('levels grow with experience and stop at 100', () => {
  assert.deepEqual([0, 1, 2, 7, 8, 50, 241, 242].map(levelOf), [1, 1, 2, 2, 3, 6, 11, 12]);
  for (let level = 2; level <= 100; level++) {
    assert.equal(levelOf(xpFor(level)), level);
    assert.equal(levelOf(xpFor(level) - 1), level - 1);
  }
  assert.equal(levelOf(1e9), 100);
  assert.equal(xpOf({ toolCount: 3, todosDone: 2, kidsDone: 1 }), 23);
});

test('pokémon evolve at levels 6 and 12 and never go back', () => {
  assert.deepEqual([1, 5, 6, 11, 12, 100].map((level) => evolve(1, level)), [1, 1, 2, 2, 3, 3]);
  assert.equal(evolve(3, 1), 3, 'a fully evolved base stays');
  assert.equal(evolve(2, 1), 2);
  assert.equal(evolve(143, 50), 143, 'single stage families never change');
  assert.deepEqual([1, 6, 12].map((level) => evolve(25, level)), [25, 26, 26], 'stages without sprite are skipped');
});

test('babies only rank in the growth of a baby', () => {
  const family = [sp(172, 10, 0, { baby: true }), sp(25, 10, 1), sp(26, 10, 2)];
  const grow = (id: number, level: number) => evolveTo(family, family.find((s) => s.id === id)!, level, 0).id;
  assert.deepEqual([1, 6, 12].map((level) => grow(25, level)), [25, 26, 26], 'a Pikachu does not wait for a Pichu stage');
  assert.deepEqual([1, 6, 12].map((level) => grow(172, level)), [172, 25, 26]);
});

test('branched evolutions are picked by seed', () => {
  assert.deepEqual([0, 1, 2, 3].map((seed) => evolve(133, 6, seed)), [134, 135, 136, 134]);
  assert.equal(evolve(133, 30, 1), 135);
  assert.equal(evolve(133, 5, 1), 133);
});
