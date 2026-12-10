import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { cleanPokemon, cleanSetting, SETTINGS, parseSettingText, settingText } from '../src/core/settings.ts';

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
    if (s.type === 'species') assert.equal(p.type, 'object', s.key);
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
  assert.equal(cleanSetting('activeMinutes', 0), 0, 'never');
  assert.equal(cleanSetting('activeMinutes', -1), undefined);
  assert.equal(cleanSetting('activeMinutes', Number.NaN), undefined);
  assert.deepEqual(cleanSetting('generations', [3, 1, 3, 10, 9]), [1, 3, 9]);
  assert.deepEqual(cleanSetting('types', ['fire', 'lava']), ['fire']);
  assert.equal(cleanSetting('generations', '1'), undefined);
  assert.equal(cleanSetting('sessionRoots', ['/tmp']), undefined, 'paths only from the settings editor');
  assert.equal(cleanSetting('speciesByAgentType', {}), undefined);
  assert.equal(cleanSetting('__proto__', true), undefined);
  assert.equal(cleanSetting('unknown', true), undefined);
});

test('folders and species by agent type round-trip through one line of text', () => {
  const byType = { orchestrator: 'Type: Null', 'plugin:Explore': 'Abra', Plan: 65 };
  const line = settingText('speciesByAgentType', byType);
  assert.equal(line, 'orchestrator = Type: Null, plugin:Explore = Abra, Plan = 65');
  assert.deepEqual(parseSettingText('speciesByAgentType', line), byType);
  assert.deepEqual(parseSettingText('speciesByAgentType', ''), {});
  assert.equal(parseSettingText('speciesByAgentType', 'Pikachu'), undefined, 'a pair needs =');
  assert.deepEqual(parseSettingText('sessionRoots', ' C:\a ; /b/c ;'), ['C:\a', '/b/c']);
  assert.equal(settingText('sessionRoots', ['C:\a', '/b/c']), 'C:\a; /b/c');
  assert.equal(parseSettingText('launchCommand', 'rm -rf /'), undefined, 'the command never comes from the view');
});

test('the Pokémon of new sessions comes from the picker, or by name from the settings file', () => {
  assert.deepEqual(cleanSetting('defaultPokemon', { species: 25, shiny: true, form: '0001', nickname: 'x' }), { species: 25, shiny: true, form: '0001' });
  assert.deepEqual(cleanSetting('defaultPokemon', {}), {}, 'random again');
  assert.deepEqual(cleanSetting('defaultPokemon', { species: 'Pikachu' }), {}, 'the view sends numbers only');
  assert.deepEqual(cleanSetting('defaultPokemon', { species: 25, form: '1' }), { species: 25 });
  assert.equal(cleanSetting('defaultPokemon', 25), undefined);
  assert.equal(cleanSetting('defaultPokemon', [25]), undefined);
  assert.deepEqual(cleanPokemon({ species: ' Pikachu ' }), { species: 'Pikachu' });
  assert.deepEqual(cleanPokemon({ species: 133, shiny: false }), { species: 133, shiny: false });
  assert.equal(cleanPokemon({}), undefined);
  assert.equal(cleanPokemon({ species: 0 }), undefined);
  assert.equal(cleanPokemon(null), undefined);
});
