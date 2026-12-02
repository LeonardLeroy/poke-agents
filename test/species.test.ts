import assert from 'node:assert/strict';
import { test } from 'node:test';
import { pickSpecies, type Species, spriteKey } from '../src/core/species.ts';

const sp = (id: number, chain: number, stage: number, extra: Partial<Species> = {}): Species => ({
  id, name: `S${id}`, fr: `S${id}`, types: [], gen: 1, chain, stage, sprite: true, shiny: true, credit: 'A', ...extra,
});
const roster = [
  sp(1, 1, 0), sp(2, 1, 1), sp(3, 1, 2),
  sp(133, 67, 0), sp(134, 67, 1), sp(135, 67, 1), sp(136, 67, 1),
  sp(143, 72, 0),
  sp(150, 77, 0, { legendary: true }),
  sp(99, 50, 0, { sprite: false }),
];

test('orchestrators get the last stage of a family, never a species without sprite', () => {
  for (let seed = 1; seed < 400; seed++) {
    const s = pickSpecies(roster, seed * 2654435761)!;
    assert.notEqual(s.id, 99);
    assert.ok([3, 134, 135, 136, 143, 150].includes(s.id), `seed ${seed} gave ${s.id}`);
  }
});

test('sub-agents in family mode step down the family', () => {
  const venusaur = roster[2]!;
  assert.equal(pickSpecies(roster, 7, venusaur)?.id, 2);
  assert.equal(pickSpecies(roster, 7, roster[1])?.id, 1);
  assert.equal(pickSpecies(roster, 7, roster[0])?.id, 1, 'first stage keeps its species');
  assert.equal(pickSpecies(roster, 7, roster[4])?.id, 133, 'branched evolutions share their base');
  assert.equal(pickSpecies(roster, 7, venusaur, 'parent')?.id, 3);
  assert.equal(pickSpecies([], 7), undefined);
});

test('legendary species are rare and sprite keys address shiny folders', () => {
  let rare = 0;
  for (let seed = 0; seed < 4800; seed++) if (pickSpecies(roster, seed)?.legendary) rare++;
  assert.ok(rare > 0 && rare <= 120, `${rare} legendary picks`);
  assert.equal(spriteKey(roster[0]!, false), '0001');
  assert.equal(spriteKey(roster[0]!, true), '0001/0000/0001');
  assert.equal(spriteKey(sp(5, 2, 0, { shiny: false }), true), '0005');
});
