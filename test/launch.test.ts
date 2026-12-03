import assert from 'node:assert/strict';
import { test } from 'node:test';
import { LAUNCH_MS, Launches, sameFolder } from '../src/core/launch.ts';

const T = 1_700_000_000_000;
const session = (id: string, startedAt: number, cwd: string | undefined = '/work/app') => ({ id, kind: 'orchestrator' as const, startedAt, cwd });

test('sessions already running are never bound', () => {
  const l = new Launches<string>();
  l.add({ terminal: 'a', cwd: '/work/app', at: T, species: 25 });
  assert.deepEqual(l.update([session('old', T - 60_000)], T + 1000), []);
  const [b] = l.update([session('old', T - 60_000), session('new', T + 2000)], T + 3000);
  assert.equal(b?.sessionId, 'new');
  assert.equal(b?.launch.species, 25);
  assert.equal(l.terminalOf('new'), 'a');
  assert.equal(l.terminalOf('old'), undefined);
});

test('several launches bind in order, one session each', () => {
  const l = new Launches<string>();
  l.add({ terminal: 'a', cwd: '/work/app', at: T });
  l.add({ terminal: 'b', cwd: '/work/app', at: T + 1000 });
  const binds = l.update([session('s2', T + 5000), session('s1', T + 2000)], T + 6000);
  assert.deepEqual(binds.map((b) => [b.sessionId, b.launch.terminal]), [['s1', 'a'], ['s2', 'b']]);
  assert.deepEqual(l.update([session('s1', T + 2000), session('s2', T + 5000), session('s3', T + 7000)], T + 8000), [], 'no launch left');
});

test('concurrent sessions of other folders are left alone', () => {
  const l = new Launches<string>();
  l.add({ terminal: 'a', cwd: 'C:\\work\\app\\', at: T });
  assert.deepEqual(l.update([session('other', T + 1000, '/work/other'), session('blank', T + 1000, undefined)], T + 2000), []);
  const [b] = l.update([session('other', T + 1000, '/work/other'), session('mine', T + 3000, 'c:/work/app')], T + 4000);
  assert.equal(b?.sessionId, 'mine');
});

test('a launch without folder takes any new session', () => {
  const l = new Launches<string>();
  l.add({ terminal: 'a', at: T });
  assert.equal(l.update([session('s', T + 1000, undefined)], T + 2000)[0]?.sessionId, 's');
});

test('launches give up after a few minutes', () => {
  const l = new Launches<string>();
  l.add({ terminal: 'a', cwd: '/work/app', at: T });
  assert.deepEqual(l.update([session('late', T + LAUNCH_MS + 1000)], T + LAUNCH_MS + 2000), []);
  assert.equal(l.terminalOf('late'), undefined);
});

test('closed terminals are forgotten, waiting or bound', () => {
  const l = new Launches<string>();
  l.add({ terminal: 'a', cwd: '/work/app', at: T });
  l.add({ terminal: 'b', cwd: '/work/app', at: T });
  l.closed('a');
  assert.equal(l.update([session('s', T + 1000)], T + 2000)[0]?.launch.terminal, 'b');
  l.closed('b');
  assert.equal(l.terminalOf('s'), undefined);
});

test('sub-agents are not sessions', () => {
  const l = new Launches<string>();
  l.add({ terminal: 'a', at: T });
  assert.deepEqual(l.update([{ id: 's/x', kind: 'subagent', startedAt: T + 1000, cwd: '/work/app' }], T + 2000), []);
});

test('folders compare whatever the separators and case', () => {
  assert.ok(sameFolder('C:\\Work\\App', 'c:/work/app/'));
  assert.ok(!sameFolder('/work/app', '/work/app2'));
});
