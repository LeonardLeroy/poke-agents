import assert from 'node:assert/strict';
import { test } from 'node:test';
import { eachLimit, formatBytes, spriteKeys } from '../src/core/offline.ts';
import type { Species } from '../src/core/species.ts';

const sp = (id: number, gen: number, extra: Partial<Species> = {}): Species => ({
  id, name: `S${id}`, fr: `S${id}`, es: `S${id}`, types: [], gen, chain: id, stage: 0, sprite: true, shiny: true, credit: 'A', ...extra,
});

test('sprite keys cover normal, shiny and forms of the chosen generations', () => {
  const roster = [
    sp(1, 1),
    sp(2, 1, { shiny: false }),
    sp(3, 1, { sprite: false }),
    sp(19, 1, { forms: [{ key: '0001', name: 'Region', types: [], shiny: true, credit: 'B' }, { key: '0002', name: 'Other', types: [], shiny: false, credit: 'C' }] }),
    sp(152, 2),
  ];
  assert.deepEqual(spriteKeys(roster, [1]), ['0001', '0001/0000/0001', '0002', '0019', '0019/0000/0001', '0019/0001', '0019/0001/0001', '0019/0002']);
  assert.deepEqual(spriteKeys(roster, [2]), ['0152', '0152/0000/0001']);
  assert.equal(spriteKeys(roster, []).length, 10, 'no generation means all of them');
});

test('the pool runs every item with limited concurrency and stops when asked', async () => {
  let running = 0;
  let peak = 0;
  const done: number[] = [];
  const job = async (n: number) => {
    peak = Math.max(peak, ++running);
    await new Promise((r) => setTimeout(r, 1));
    done.push(n);
    running--;
  };
  await eachLimit([1, 2, 3, 4, 5, 6, 7], 3, job);
  assert.deepEqual(done.sort(), [1, 2, 3, 4, 5, 6, 7]);
  assert.equal(peak, 3);

  done.length = 0;
  await eachLimit([1, 2, 3, 4, 5], 2, job, () => done.length >= 2);
  assert.ok(done.length < 5, 'stopped early');
  await eachLimit([], 4, job);
});

test('sizes read in bytes, kilobytes and megabytes', () => {
  assert.equal(formatBytes(0), '0 byte');
  assert.equal(formatBytes(512), '512 byte');
  assert.equal(formatBytes(1500), '1.5 kB');
  assert.equal(formatBytes(12_345_678), '12.3 MB');
  assert.match(formatBytes(12_345_678, 'fr'), /^12,3\s?Mo$/);
});
