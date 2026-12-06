import assert from 'node:assert/strict';
import { test } from 'node:test';
import { cleanSeason, seasonFor, seasonOf } from '../src/core/season.ts';

test('the season follows the month, or the one picked', () => {
  const at = (month: number) => seasonOf(new Date(2026, month, 15));
  assert.deepEqual([0, 1, 2, 4, 5, 7, 8, 10, 11].map(at), ['winter', 'winter', 'spring', 'spring', 'summer', 'summer', 'autumn', 'autumn', 'winter']);
  assert.equal(seasonFor('auto', new Date(2026, 9, 1)), 'autumn');
  assert.equal(seasonFor('spring', new Date(2026, 9, 1)), 'spring');
  assert.equal(cleanSeason('winter'), 'winter');
  assert.equal(cleanSeason('monsoon'), 'auto');
  assert.equal(cleanSeason(undefined), 'auto');
});
