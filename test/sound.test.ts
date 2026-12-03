import assert from 'node:assert/strict';
import { test } from 'node:test';
import { CueGate, isWaiting, startedWaiting } from '../src/core/sound.ts';

test('the same cue is throttled, other cues are not', () => {
  const gate = new CueGate();
  assert.equal(gate.allow('spawn', 0), true);
  assert.equal(gate.allow('spawn', 100), false);
  assert.equal(gate.allow('recall', 100), true);
  assert.equal(gate.allow('spawn', 150), true);
});

test('a few cues per second at most', () => {
  const gate = new CueGate();
  const cues = ['spawn', 'recall', 'waiting', 'levelUp'] as const;
  assert.deepEqual(cues.map((c) => gate.allow(c, 10)), [true, true, true, true]);
  assert.equal(gate.allow('spawn', 500), false);
  assert.equal(gate.allow('spawn', 1100), true);
});

test('waiting chimes once per episode', () => {
  assert.equal(startedWaiting(false, { activity: 'waiting' }), true);
  assert.equal(startedWaiting(true, { activity: 'waiting' }), false);
  assert.equal(startedWaiting(false, { activity: 'running', maybeWaiting: true }), true);
  assert.equal(startedWaiting(false, { activity: 'running' }), false);
  assert.equal(isWaiting({ activity: 'idle' }), false);
});
