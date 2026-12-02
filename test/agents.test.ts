import assert from 'node:assert/strict';
import { test } from 'node:test';
import { AgentStore, LINGER_MS, SLEEP_MS, WAIT_MS } from '../src/core/agents.ts';
import { parseLine } from '../src/core/transcript.ts';
import { promptLine, resultLine, textLine, titleLine, toolLine } from './fixtures.ts';

const T = 1_700_000_000_000;

function setup() {
  const store = new AgentStore();
  const id = store.ensureSession('s1', T);
  const feed = (agentId: string, ...lines: string[]) => store.apply(agentId, lines.flatMap(parseLine));
  const get = (agentId: string, now: number) => store.snapshot(now).find((a) => a.id === agentId);
  return { store, id, feed, get };
}

test('orchestrator activity follows its tool calls', () => {
  const { id, feed, get } = setup();
  feed(id, titleLine('Refactor lab'), promptLine('please refactor', T));
  assert.equal(get(id, T + 10)?.activity, 'thinking');
  assert.equal(get(id, T + 10)?.title, 'Refactor lab');
  assert.equal(get(id, T + 10)?.task, 'please refactor');

  feed(id, toolLine('r1', 'Read', { file_path: '/w/a.ts' }, T + 100));
  let a = get(id, T + 200)!;
  assert.equal(a.activity, 'reading');
  assert.equal(a.detail, 'a.ts');
  assert.equal(a.model, 'model-x');

  feed(id, resultLine('r1', T + 300), toolLine('e1', 'Edit', { file_path: '/w/a.ts' }, T + 400));
  a = get(id, T + 500)!;
  assert.equal(a.activity, 'writing');
  assert.deepEqual(a.files.map((f) => [f.path, f.write]), [['/w/a.ts', true]]);
  assert.equal(a.history[0]?.ms, 200);

  assert.equal(get(id, T + 400 + WAIT_MS + 1)?.maybeWaiting, true, 'long pending edit looks like a permission prompt');

  feed(id, resultLine('e1', T + 600, true), textLine('All done', T + 700));
  a = get(id, T + 800)!;
  assert.equal(a.activity, 'idle');
  assert.equal(a.errorCount, 1);
  assert.equal(a.lastErrorAt, T + 600);
  assert.equal(get(id, T + 700 + SLEEP_MS + 1)?.activity, 'sleeping');
});

test('usage is counted once per assistant message', () => {
  const { id, feed, get } = setup();
  const line = toolLine('b1', 'Bash', { command: 'ls' }, T);
  feed(id, line, line);
  assert.deepEqual(get(id, T)?.tokens, { output: 50, context: 1015 });
});

test('planning tools fill the task list', () => {
  const { id, feed, get } = setup();
  feed(id, toolLine('p1', 'TodoWrite', { todos: [{ content: 'Parse', status: 'completed' }, { content: 'Render', status: 'in_progress' }, { content: 'Ship', status: 'weird' }] }, T));
  assert.deepEqual(get(id, T)?.todos, [
    { text: 'Parse', status: 'completed' },
    { text: 'Render', status: 'in_progress' },
    { text: 'Ship', status: 'pending' },
  ]);
});

test('experience comes from tools, finished todos and finished sub-agents, and never drops', () => {
  const { id, feed, get } = setup();
  const todos = (...status: string[]) => ({ todos: status.map((s, i) => ({ content: `T${i}`, status: s })) });
  feed(id, toolLine('p1', 'TodoWrite', todos('completed', 'in_progress'), T));
  assert.equal(get(id, T)?.xp, 1 + 5);
  feed(id, toolLine('p2', 'TodoWrite', todos('completed', 'completed'), T + 10));
  assert.equal(get(id, T + 10)?.xp, 2 + 10);
  feed(id, toolLine('p3', 'TodoWrite', todos('pending'), T + 20));
  assert.equal(get(id, T + 20)?.xp, 3 + 10, 'a new list takes nothing back');
  feed(id, toolLine('a1', 'Agent', { description: 'Explore', prompt: 'Look' }, T + 30), resultLine('a1', T + 40));
  assert.equal(get(id, T + 40)?.xp, 4 + 10 + 10);
  assert.equal(get(id, T + 40)?.level, 4);
  assert.equal(get(id, T + 40 + LINGER_MS + 1)?.xp, 24, 'the sub-agent left the lab, its experience stays');
  assert.equal(get('s1/a1', T + 40)?.xp, 0);
});

test('sub-agents are spawned by the orchestrator, work, and finish', () => {
  const { store, id, feed, get } = setup();
  feed(id, toolLine('spawn1', 'Agent', { description: 'Explore repo', subagent_type: 'Explore', prompt: 'Find the parser' }, T));
  assert.equal(get(id, T)?.activity, 'delegating');
  const subId = 's1/spawn1';
  let sub = get(subId, T)!;
  assert.equal(sub.parentId, id);
  assert.equal(sub.depth, 1);
  assert.equal(sub.agentType, 'Explore');
  assert.equal(sub.task, 'Find the parser');

  // the transcript file of the sub-agent shows up and is linked through toolUseId
  assert.equal(store.ensureSubagent('s1', 'abc', { toolUseId: 'spawn1', agentType: 'Explore', spawnDepth: 1 }, T), subId);
  feed(subId, toolLine('g1', 'Grep', { pattern: 'parse' }, T + 50));
  sub = get(subId, T + 60)!;
  assert.equal(sub.activity, 'searching');
  assert.equal(sub.detail, 'parse');

  feed(id, resultLine('spawn1', T + 1000));
  assert.equal(get(subId, T + 1001)?.activity, 'done');
  assert.equal(get(id, T + 1001)?.activity, 'thinking');
  assert.equal(get(subId, T + 1000 + LINGER_MS + 1), undefined, 'finished sub-agents disappear after the recall');
});

test('sub-agent file seen before the spawning call, nested spawns, background agents', () => {
  const { store, id, feed, get } = setup();
  const subId = store.ensureSubagent('s1', 'f1', { toolUseId: 'sp1', description: 'Plan', agentType: 'Plan' }, T);
  feed(id, toolLine('sp1', 'Agent', { description: 'Plan work', prompt: 'Plan it', run_in_background: true }, T));
  assert.equal(get(subId, T)?.task, 'Plan it');
  assert.equal(get(subId, T)?.agentType, 'Plan');

  feed(subId, toolLine('sp2', 'Task', { description: 'Deep dive', subagent_type: 'Explore' }, T + 10));
  const nested = get('s1/sp2', T + 10)!;
  assert.equal(nested.parentId, subId);
  assert.equal(nested.depth, 2);

  feed(id, resultLine('sp1', T + 20));
  assert.notEqual(get(subId, T + 30)?.activity, 'done', 'a background agent keeps working after its launch result');
  store.ensureSubagent('s1', 'f1', { toolUseId: 'sp1', finished: true }, T + 40);
  assert.equal(get(subId, T + 41)?.activity, 'done');
});

test('agents launched in the background without the input flag wait for their meta to finish', () => {
  const { store, id, feed, get } = setup();
  feed(id, toolLine('sp3', 'Agent', { description: 'Review code', prompt: 'Review it' }, T));
  feed(id, resultLine('sp3', T + 5, false, { toolUseResult: { isAsync: true, status: 'async_launched', agentId: 'f3' } }));
  assert.notEqual(get('s1/sp3', T + 30)?.activity, 'done', 'the launch confirmation is not the end');
  store.ensureSubagent('s1', 'f3', { toolUseId: 'sp3', finished: true }, T + 60);
  assert.equal(get('s1/sp3', T + 61)?.activity, 'done');
});

test('interruptions end the turn', () => {
  const { id, feed, get } = setup();
  feed(id, toolLine('b1', 'Bash', { command: 'sleep 100' }, T), promptLine('[Request interrupted by user]', T + 5));
  assert.equal(get(id, T + 6)?.activity, 'idle');
});
