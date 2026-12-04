import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BIOMES, cleanBiome, defaultLayout, layoutKey } from '../src/core/biome.ts';
import { cleanLayout, DEFAULT_LAYOUT, survey } from '../src/core/layout.ts';
import { cleanSetting } from '../src/core/settings.ts';

test('every biome ships a clean layout with a workstation in reach for every activity', () => {
  for (const biome of BIOMES) {
    const layout = defaultLayout(biome);
    assert.deepEqual(cleanLayout(layout), layout, biome);
    assert.deepEqual(survey(layout).missing, [], biome);
  }
  assert.equal(defaultLayout('lab'), DEFAULT_LAYOUT);
});

test('the biome setting falls back to the lab', () => {
  assert.equal(cleanBiome('cave'), 'cave');
  assert.equal(cleanBiome('moon'), 'lab');
  assert.equal(cleanBiome(undefined), 'lab');
  assert.equal(cleanBiome('__proto__'), 'lab');
  assert.equal(cleanSetting('biome', 'snow'), 'snow');
  assert.equal(cleanSetting('biome', 'moon'), undefined);
});

test('the lab keeps the layout saved before biomes, the others get their own', () => {
  assert.equal(layoutKey('lab'), 'layout');
  assert.equal(new Set(BIOMES.map(layoutKey)).size, BIOMES.length);
});
