import assert from 'node:assert/strict';
import { test } from 'node:test';
import { activityOf, isTestRun } from '../src/core/activity.ts';
import { SUN_MS, weatherOf } from '../src/core/weather.ts';
import type { Action, Activity, AgentView } from '../src/shared/protocol.ts';

const T = 1_700_000_000_000;
const S = 1000;
const MIN = 60 * S;

/** A finished tool call: started at `t`, took `ms`; no `ms` while it runs. */
const act = (tool: string, detail: string, t: number, ms?: number, error = false): Action => ({ tool, detail, activity: activityOf(tool), t, ms, error });
const failed = (t: number) => act('Bash', 'npm test', t, S, true);
const passed = (t: number) => act('Bash', 'npm test', t, S);
const grep = (t: number) => act('Grep', 'needle', t, 100);

const agent = (history: Action[], activity: Activity = 'idle'): AgentView => ({
  id: 'a', sessionId: 's', depth: 0, kind: 'orchestrator', title: 'Agent', activity, maybeWaiting: false, todos: [], files: [], history,
  tokens: { output: 0, context: 0 }, startedAt: T, lastEventAt: T, toolCount: 0, errorCount: 0, toolsUsed: {}, activityMs: {}, xp: 0, level: 1, tasks: [],
});

test('test runs are commands whose detail looks like tests', () => {
  assert.ok(isTestRun('Bash', 'npm test -- oauth'));
  assert.ok(isTestRun('PowerShell', 'Run the test suite'));
  assert.ok(isTestRun('Bash', 'pytest -q'));
  assert.ok(!isTestRun('Read', 'oauth.test.ts'), 'reading a test file runs nothing');
  assert.ok(!isTestRun('Bash', 'npm run build'));
});

test('the lab stays clear without errors, tests or searches', () => {
  assert.deepEqual(weatherOf([], T), { kind: 'clear', strength: 0 });
  assert.deepEqual(weatherOf([agent([act('Read', 'a.ts', T, S), act('Edit', 'a.ts', T + S, S)])], T + 5 * S).kind, 'clear');
});

test('it rains once errors pile up, harder with more of them', () => {
  assert.equal(weatherOf([agent([failed(T)])], T + 5 * S).kind, 'clear', 'one error is not enough');
  const two = weatherOf([agent([failed(T)]), agent([act('Read', 'gone.ts', T + 2 * S, S, true)])], T + 5 * S);
  assert.equal(two.kind, 'rain', 'errors of every agent count');
  const six = weatherOf([agent([0, 1, 2, 3, 4, 5].map((i) => failed(T + i * S)))], T + 10 * S);
  assert.ok(two.strength < six.strength && six.strength === 1);
  assert.equal(weatherOf([agent([failed(T), failed(T + S)])], T + 4 * MIN).kind, 'clear', 'old errors dried up');
});

test('a green test run stops the rain and brings the sun, which fades over five minutes', () => {
  const fixed = agent([failed(T), failed(T + 10 * S), act('Edit', 'oauth.ts', T + 20 * S, S), passed(T + 30 * S)]);
  const sun = weatherOf([fixed], T + 31 * S);
  assert.equal(sun.kind, 'sun');
  assert.ok(sun.strength > 0.99);
  const later = weatherOf([fixed], T + 31 * S + SUN_MS / 2);
  assert.equal(later.kind, 'sun');
  assert.ok(Math.abs(later.strength - 0.5) < 0.01);
  assert.equal(weatherOf([fixed], T + 32 * S + SUN_MS).kind, 'clear');
  assert.equal(weatherOf([fixed, agent([act('Grep', 'x', T + 4 * MIN, S, true)])], T + 4 * MIN + 5 * S).kind, 'clear', 'an error after the green run hides the sun');
  assert.equal(weatherOf([agent([failed(T), failed(T + S), act('Bash', 'npm test', T + 2 * S)])], T + 3 * S).kind, 'rain', 'a run still going proves nothing');
});

test('a sandstorm blows during big searches', () => {
  assert.equal(weatherOf([agent([], 'searching'), agent([], 'searching')], T).kind, 'clear');
  const three = weatherOf([agent([], 'searching'), agent([], 'searching'), agent([], 'searching')], T);
  assert.equal(three.kind, 'sand', 'three agents searching at once');
  const many = (n: number) => weatherOf([agent(Array.from({ length: n }, (_, i) => grep(T + i * S)))], T + 20 * S);
  assert.equal(many(7).kind, 'clear');
  assert.equal(many(8).kind, 'sand', 'eight searches in the last minute');
  assert.ok(many(8).strength < many(16).strength && many(16).strength === 1);
  assert.equal(weatherOf([agent(Array.from({ length: 8 }, (_, i) => grep(T + i * S)))], T + 2 * MIN).kind, 'clear', 'the dust settles');
});

test('rain comes before sand, sand before sun', () => {
  const searching = [agent([], 'searching'), agent([], 'searching'), agent([], 'searching')];
  assert.equal(weatherOf([...searching, agent([failed(T), failed(T + S)])], T + 2 * S).kind, 'rain');
  assert.equal(weatherOf([...searching, agent([passed(T)])], T + 2 * S).kind, 'sand');
});
