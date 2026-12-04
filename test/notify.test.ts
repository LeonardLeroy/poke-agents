import assert from 'node:assert/strict';
import { test } from 'node:test';
import { GUESS_NOTIFY_MS, WaitNotifier } from '../src/core/notify.ts';

const T = 1_000_000;
const ids = (list: { id: string }[]) => list.map((a) => a.id);

test('a confirmed wait is notified at once, then not again in the same episode', () => {
  const n = new WaitNotifier();
  const a = { id: 'a', activity: 'waiting', lastEventAt: T };
  assert.deepEqual(ids(n.due([a], T)), ['a']);
  assert.deepEqual(ids(n.due([a], T + 1000)), []);
});

test('an agent that moves on is notified again on its next wait', () => {
  const n = new WaitNotifier();
  n.due([{ id: 'a', activity: 'waiting', lastEventAt: T }], T);
  assert.deepEqual(ids(n.due([{ id: 'a', activity: 'running', lastEventAt: T + 10 }], T + 10)), []);
  assert.deepEqual(ids(n.due([{ id: 'a', activity: 'waiting', lastEventAt: T + 20 }], T + 20)), ['a']);
});

test('a guessed wait is notified only once the stall lasts', () => {
  const n = new WaitNotifier();
  const a = { id: 'a', activity: 'running', maybeWaiting: true, lastEventAt: T };
  assert.deepEqual(ids(n.due([a], T + GUESS_NOTIFY_MS - 1)), []);
  assert.deepEqual(ids(n.due([a], T + GUESS_NOTIFY_MS)), ['a']);
  assert.deepEqual(ids(n.due([a], T + GUESS_NOTIFY_MS * 2)), []);
});

test('busy agents and agents gone are not notified, several waiting ones are', () => {
  const n = new WaitNotifier();
  const list = [
    { id: 'a', activity: 'waiting', lastEventAt: T },
    { id: 'b', activity: 'running', maybeWaiting: false, lastEventAt: 0 },
    { id: 'c', activity: 'waiting', lastEventAt: T },
  ];
  assert.deepEqual(ids(n.due(list, T)), ['a', 'c']);
  n.due([], T + 1);
  assert.deepEqual(ids(n.due(list, T + 2)), ['a', 'c']);
});
