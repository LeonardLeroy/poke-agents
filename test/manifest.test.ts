import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));

test('every view lives in a contributed panel container', () => {
  const containers = pkg.contributes.viewsContainers.panel.map((c: { id: string }) => c.id);
  for (const id of Object.keys(pkg.contributes.views)) assert.ok(containers.includes(id), id);
});

test('commands and settings use the extension prefix', () => {
  for (const c of pkg.contributes.commands) assert.match(c.command, /^pokemonAgents\./);
  for (const key of Object.keys(pkg.contributes.configuration?.properties ?? {})) {
    assert.match(key, /^pokemonAgents\./);
  }
});
