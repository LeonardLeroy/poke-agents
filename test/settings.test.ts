import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { cleanSetting, SETTINGS } from '../src/core/settings.ts';

type Schema = { type: string; scope?: string; enum?: unknown[]; minimum?: number; items?: { enum?: unknown[] } };
const properties: Record<string, Schema> = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')).contributes.configuration.properties;

test('the panel shows every setting, with the schema of package.json', () => {
  assert.deepEqual(SETTINGS.map((s) => `pokeAgents.${s.key}`).sort(), Object.keys(properties).sort());
  for (const s of SETTINGS) {
    const p = properties[`pokeAgents.${s.key}`]!;
    if (s.type === 'boolean') assert.equal(p.type, 'boolean', s.key);
    if (s.type === 'enum') assert.deepEqual(s.values, p.enum, s.key);
    if (s.type === 'number') assert.equal(s.min, p.minimum, s.key);
    if (s.type === 'list') assert.deepEqual(s.values, p.items?.enum, s.key);
    if (s.type === 'link') assert.ok(p.type === 'array' || p.type === 'object', s.key);
    if (s.type === 'text') assert.equal(p.type, 'string', s.key);
  }
});

test('a command run in a shell cannot come from a workspace or the view', () => {
  for (const s of SETTINGS.filter((s) => s.type === 'text')) {
    assert.ok(['machine', 'application'].includes(properties[`pokeAgents.${s.key}`]!.scope!), s.key);
    assert.equal(cleanSetting(s.key, 'rm -rf /'), undefined, s.key);
  }
});

test('values from the view are checked before they are written', () => {
  assert.equal(cleanSetting('weather', false), false);
  assert.equal(cleanSetting('weather', 'no'), undefined);
  assert.equal(cleanSetting('timeOfDay', 'night'), 'night');
  assert.equal(cleanSetting('timeOfDay', 'noon'), undefined);
  assert.equal(cleanSetting('frameRate', 60), 60);
  assert.equal(cleanSetting('frameRate', '60'), undefined);
  assert.equal(cleanSetting('frameRate', 45), undefined);
  assert.equal(cleanSetting('shinyRate', 7.6), 8);
  assert.equal(cleanSetting('shinyRate', -1), undefined);
  assert.equal(cleanSetting('activeMinutes', 0.5), undefined);
  assert.equal(cleanSetting('activeMinutes', Number.NaN), undefined);
  assert.deepEqual(cleanSetting('generations', [3, 1, 3, 10, 9]), [1, 3, 9]);
  assert.deepEqual(cleanSetting('types', ['fire', 'lava']), ['fire']);
  assert.equal(cleanSetting('generations', '1'), undefined);
  assert.equal(cleanSetting('sessionRoots', ['/tmp']), undefined, 'paths only from the settings editor');
  assert.equal(cleanSetting('speciesByAgentType', {}), undefined);
  assert.equal(cleanSetting('__proto__', true), undefined);
  assert.equal(cleanSetting('unknown', true), undefined);
});
