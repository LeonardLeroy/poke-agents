import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { ACTIVITY_LABEL } from '../src/core/activity.ts';
import { ES, FR, KO, setLanguage, tr, trn } from '../src/core/i18n.ts';
import { KINDS, MATERIALS } from '../src/core/layout.ts';
import { SETTINGS, TOOLS } from '../src/core/settings.ts';

const source = (dir: string) => readdirSync(new URL(`../src/${dir}/`, import.meta.url)).filter((f) => f.endsWith('.ts')).map((f) => readFileSync(new URL(`../src/${dir}/${f}`, import.meta.url), 'utf8'));
const literal = String.raw`'((?:[^'\\]|\\.)*)'`;
/** The texts passed as literals to `tr` and `trn`. */
function used(code: string, fn = 'tr'): string[] {
  const out: string[] = [];
  for (const m of code.matchAll(new RegExp(String.raw`\b${fn}\(\s*${literal}`, 'g'))) out.push(m[1]!);
  for (const m of code.matchAll(new RegExp(String.raw`\btrn\([^,]+,\s*${literal},\s*${literal}`, 'g'))) out.push(m[1]!, m[2]!);
  return out.map((s) => s.replace(/\\(.)/g, '$1'));
}
const holes = (s: string) => [...s.matchAll(/\{\w+\}/g)].map((m) => m[0]).sort();

test('every interface text of the webview has a French entry with the same placeholders', () => {
  const keys = new Set([
    ...[...source('core'), ...source('webview')].flatMap((code) => used(code)),
    // texts translated where they are shown
    ...Object.values(ACTIVITY_LABEL),
    ...SETTINGS.flatMap((s) => [s.label, s.group, ...(s.hint ? [s.hint] : []), ...('values' in s ? s.values.filter((v) => typeof v === 'string') : [])]),
    ...Object.values(KINDS).map((k) => k.name),
    ...Object.values(MATERIALS),
    ...TOOLS.map((t) => t.label),
    // names of the lab pieces, shown in the editor
    ...[...readFileSync(new URL('../src/webview/scene.ts', import.meta.url), 'utf8').matchAll(/\bname: '([^']+)'/g)].map((m) => m[1]!),
  ]);
  assert.ok(keys.size > 150, `${keys.size} texts found`);
  const missing = [...keys].filter((k) => !(k in FR));
  assert.deepEqual(missing, []);
  for (const [en, fr] of Object.entries(FR)) assert.deepEqual(holes(fr), holes(en), en);
  assert.deepEqual(Object.keys(ES).sort(), Object.keys(FR).sort(), 'Spanish has the same texts as French');
  assert.deepEqual(Object.keys(KO).sort(), Object.keys(FR).sort(), 'Korean has the same texts as French');
  for (const [en, text] of Object.entries(KO)) assert.deepEqual(holes(text), holes(en), en);
  for (const [en, es] of Object.entries(ES)) assert.deepEqual(holes(es), holes(en), en);
});

test('every host text has a French entry with the same placeholders', () => {
  const bundle: Record<string, string> = JSON.parse(readFileSync(new URL('../l10n/bundle.l10n.fr.json', import.meta.url), 'utf8'));
  const keys = new Set(used(readFileSync(new URL('../src/extension.ts', import.meta.url), 'utf8')));
  assert.ok(keys.size > 20, `${keys.size} texts found`);
  assert.deepEqual([...keys].filter((k) => !(k in bundle)), []);
  assert.deepEqual(Object.keys(bundle).filter((k) => !keys.has(k)), [], 'unused entries');
  for (const [en, fr] of Object.entries(bundle)) assert.deepEqual(holes(fr), holes(en), en);
  const ko: Record<string, string> = JSON.parse(readFileSync(new URL('../l10n/bundle.l10n.ko.json', import.meta.url), 'utf8'));
  assert.deepEqual(Object.keys(ko).sort(), Object.keys(bundle).sort(), 'Korean has the same texts as French');
  for (const [en, text] of Object.entries(ko)) assert.deepEqual(holes(text), holes(en), en);
  const es: Record<string, string> = JSON.parse(readFileSync(new URL('../l10n/bundle.l10n.es.json', import.meta.url), 'utf8'));
  assert.deepEqual(Object.keys(es).sort(), Object.keys(bundle).sort(), 'Spanish has the same texts as French');
  for (const [en, text] of Object.entries(es)) assert.deepEqual(holes(text), holes(en), en);
});

test('texts follow the language, English for anything missing', () => {
  try {
    setLanguage('fr-ca');
    assert.equal(tr('Settings'), 'Paramètres');
    assert.equal(tr('{name} is done', { name: 'Pikachu' }), 'Pikachu a terminé');
    assert.equal(tr('not a known text'), 'not a known text');
    assert.equal(trn(0, '{n} error', '{n} errors'), '0 erreur');
    setLanguage('es-MX');
    assert.equal(tr('Settings'), 'Ajustes');
    assert.equal(trn(1, '{n} error', '{n} errors'), '1 error');
    setLanguage('ko-KR');
    assert.equal(tr('Settings'), '설정');
    assert.equal(tr('Generation {n}', { n: 3 }), '3세대');
    for (const n of [0, 1, 2]) assert.equal(trn(n, '{n} error', '{n} errors'), `오류 ${n}건`);
    setLanguage('de');
    assert.equal(tr('Settings'), 'Settings');
    assert.equal(trn(0, '{n} error', '{n} errors'), '0 errors');
  } finally {
    setLanguage('en');
  }
});
