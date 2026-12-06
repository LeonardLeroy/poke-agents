import assert from 'node:assert/strict';
import { test } from 'node:test';
import { AgentStore, SLOW_WAIT_MS } from '../src/core/agents.ts';
import type { HookEvent } from '../src/core/hooks.ts';
import { parseLine } from '../src/core/transcript.ts';
import { promptLine, resultLine, textLine, toolLine } from './fixtures.ts';

const T = 1_700_000_000_000;
const ASK = 'The agent needs your permission to use Bash';

function setup() {
  const store = new AgentStore();
  const id = store.ensureSession('s1', T);
  const feed = (agentId: string, ...lines: string[]) => store.apply(agentId, lines.flatMap(parseLine));
  const hook = (event: HookEvent['event'], t: number, extra: Partial<HookEvent> = {}) => store.hook({ event, session: 's1', t, ...extra });
  const get = (agentId: string, now: number) => store.snapshot(now).find((a) => a.id === agentId)!;
  return { store, id, feed, hook, get };
}

test('a permission notification makes the agent wait at once, its next activity clears it', () => {
  const { id, feed, hook, get } = setup();
  feed(id, promptLine('go', T), toolLine('b1', 'Bash', { command: 'rm -rf build' }, T + 10));
  assert.equal(get(id, T + 20).activity, 'running');
  hook('Notification', T + 30, { message: ASK });
  const a = get(id, T + 40);
  assert.equal(a.activity, 'waiting');
  assert.equal(a.maybeWaiting, false);
  assert.equal(a.tool, 'Bash');
  assert.equal(a.question, ASK);
  feed(id, resultLine('b1', T + 900));
  assert.equal(get(id, T + 901).activity, 'thinking');
  assert.equal(get(id, T + 901).question, undefined);
});

test('idle reminders do not count as a permission prompt', () => {
  const { id, feed, hook, get } = setup();
  feed(id, promptLine('go', T), textLine('done', T + 10));
  hook('Notification', T + 60_000, { message: 'The agent is waiting for your input', kind: 'idle_prompt' });
  assert.equal(get(id, T + 60_001).activity, 'idle');
});

test('with hooks the timing guess is left out', () => {
  const { id, feed, hook, get } = setup();
  assert.equal(get(id, T).maybeWaiting, false);
  feed(id, promptLine('go', T), toolLine('b1', 'Bash', { command: 'make' }, T + 10));
  assert.equal(get(id, T + 10 + SLOW_WAIT_MS + 1).maybeWaiting, true, 'no hook yet: heuristic');
  hook('UserPromptSubmit', T);
  assert.equal(get(id, T + 10 + SLOW_WAIT_MS + 1).maybeWaiting, false);
  assert.equal(get(id, T + 10 + SLOW_WAIT_MS + 1).activity, 'running');
});

test('the prompt of a sub-agent goes to the agent whose tool call waits', () => {
  const { store, id, feed, hook, get } = setup();
  feed(id, promptLine('go', T), toolLine('sp1', 'Agent', { description: 'Fix', prompt: 'fix it' }, T + 10));
  const sub = store.ensureSubagent('s1', 'f1', { toolUseId: 'sp1' }, T + 20);
  feed(sub, toolLine('e1', 'Edit', { file_path: '/w/a.ts' }, T + 30));
  hook('Notification', T + 40, { message: ASK });
  assert.equal(get(sub, T + 50).activity, 'waiting');
  assert.equal(get(id, T + 50).activity, 'delegating');
  hook('UserPromptSubmit', T + 60);
  assert.equal(get(sub, T + 70).activity, 'writing');
});

test('stop ends the turn exactly and late transcript lines do not reopen it', () => {
  const { id, feed, hook, get } = setup();
  feed(id, promptLine('go', T), toolLine('b1', 'Bash', { command: 'ls' }, T + 10));
  hook('Stop', T + 100);
  assert.equal(get(id, T + 101).activity, 'idle');
  feed(id, resultLine('b1', T + 50), textLine('done', T + 90, 'tool_use'));
  assert.equal(get(id, T + 102).activity, 'idle');
  hook('UserPromptSubmit', T + 200);
  assert.equal(get(id, T + 201).activity, 'thinking');
  feed(id, promptLine('again', T + 200), toolLine('r1', 'Read', { file_path: '/w/a.ts' }, T + 300));
  assert.equal(get(id, T + 301).activity, 'reading');
});

test('stale hook events from a spool read late are ignored', () => {
  const { id, feed, hook, get } = setup();
  feed(id, promptLine('go', T), toolLine('b1', 'Bash', { command: 'ls' }, T + 10), resultLine('b1', T + 500), toolLine('r1', 'Read', { file_path: '/w/a' }, T + 600));
  hook('Notification', T + 20, { message: ASK });
  hook('Stop', T + 30);
  hook('UserPromptSubmit', T + 5);
  assert.equal(get(id, T + 601).activity, 'reading');
});

test('subagent stop finishes the sub-agent named by its file id', () => {
  const { store, id, feed, hook, get } = setup();
  feed(id, promptLine('go', T), toolLine('sp1', 'Agent', { prompt: 'a', run_in_background: true }, T + 10), toolLine('sp2', 'Agent', { prompt: 'b', run_in_background: true }, T + 11));
  const one = store.ensureSubagent('s1', 'f1', { toolUseId: 'sp1' }, T + 20);
  const two = store.ensureSubagent('s1', 'f2', { toolUseId: 'sp2' }, T + 20);
  hook('SubagentStop', T + 30);
  assert.notEqual(get(one, T + 31).activity, 'done', 'ambiguous without an id');
  hook('SubagentStop', T + 40, { agent: 'f2' });
  assert.equal(get(two, T + 41).activity, 'done');
  assert.notEqual(get(one, T + 41).activity, 'done');
  hook('SubagentStop', T + 50);
  assert.equal(get(one, T + 51).activity, 'done', 'the lone one left');
});

test('events of unknown sessions and sub-agent ids are ignored', () => {
  const { store, id, get } = setup();
  store.hook({ event: 'Stop', session: 'other', t: T + 1 });
  store.hook({ event: 'Stop', session: `${id}/x`, t: T + 1 });
  assert.equal(get(id, T + 2).activity, 'thinking');
  assert.equal(store.snapshot(T + 2).length, 1);
});
