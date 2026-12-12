import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';

const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));

test('every view lives in a contributed panel container', () => {
  const containers = pkg.contributes.viewsContainers.panel.map((c: { id: string }) => c.id);
  for (const id of Object.keys(pkg.contributes.views)) assert.ok(containers.includes(id), id);
});

test('commands and settings use the extension prefix', () => {
  for (const c of pkg.contributes.commands) assert.match(c.command, /^pokeAgents\./);
  for (const key of Object.keys(pkg.contributes.configuration?.properties ?? {})) {
    assert.match(key, /^pokeAgents\./);
  }
});

const nls = (lang = '') => JSON.parse(readFileSync(new URL(`../package.nls${lang && `.${lang}`}.json`, import.meta.url), 'utf8')) as Record<string, string>;

test('every manifest string has a text in every supported language', () => {
  const en = nls();
  for (const [, key] of JSON.stringify(pkg).matchAll(/"%([\w.]+)%"/g)) assert.ok(key! in en, key);
  // code spans such as `0` or `#pokeAgents.generations#` stay as they are
  const code = (s: string) => (s.match(/`[^`]*`/g) ?? []).sort();
  for (const lang of ['fr', 'es', 'ko']) {
    const other = nls(lang);
    assert.deepEqual(Object.keys(other).sort(), Object.keys(en).sort(), lang);
    for (const key of Object.keys(en)) assert.deepEqual(code(other[key]!), code(en[key]!), `${lang} ${key}`);
  }
});
