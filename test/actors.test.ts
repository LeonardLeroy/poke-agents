import assert from 'node:assert/strict';
import { test } from 'node:test';
import { type Activity } from '../src/shared/protocol.ts';
import { showsCrystal } from '../src/webview/actors.ts';

test('planning wears the crystal right away', () => {
  assert.equal(showsCrystal('planning', 0), true);
});

test('only a long think wears the crystal', () => {
  assert.equal(showsCrystal('thinking', 0), false);
  assert.equal(showsCrystal('thinking', 7999), false);
  assert.equal(showsCrystal('thinking', 8000), true);
  assert.equal(showsCrystal('thinking', 60_000), true);
});

test('other activities never wear the crystal', () => {
  const others = ['idle', 'sleeping', 'reading', 'writing', 'running', 'searching', 'browsing', 'delegating', 'waiting', 'tooling', 'done'] as const satisfies readonly Activity[];
  for (const activity of others) assert.equal(showsCrystal(activity, 60 * 60_000), false, activity);
});
