import assert from 'node:assert/strict';
import { test } from 'node:test';
import { announcements, summary } from '../src/core/announce.ts';
import type { AgentView } from '../src/shared/protocol.ts';

const agent = (id: string, change: Partial<AgentView> = {}): AgentView => ({
  id, sessionId: 's', depth: 0, kind: 'orchestrator', title: id, activity: 'thinking', maybeWaiting: false, todos: [], files: [], history: [],
  tokens: { output: 0, context: 0 }, startedAt: 0, lastEventAt: 0, toolCount: 0, errorCount: 0, toolsUsed: {}, activityMs: {}, xp: 0, level: 1, tasks: [],
  ...change,
});

test('an unchanged snapshot says nothing', () => {
  const team = [agent('a'), agent('a/1', { kind: 'subagent', parentId: 'a' })];
  assert.deepEqual(announcements(team, team.map((a) => ({ ...a, lastEventAt: 500 }))), []);
});

test('a wait is said once, with the question', () => {
  const asking = agent('a', { activity: 'waiting', question: 'Run npm test?' });
  assert.deepEqual(announcements([agent('a')], [asking]), ['a waits for you: Run npm test?']);
  assert.deepEqual(announcements([asking], [asking]), []);
  assert.deepEqual(announcements([agent('a')], [agent('a', { maybeWaiting: true })]), ['a waits for you']);
});

test('finishes and new sub-agents are said, with the given name', () => {
  const name = (a: AgentView) => `Mon ${a.id}`;
  const prev = [agent('a'), agent('a/1', { kind: 'subagent', parentId: 'a' })];
  const next = [agent('a'), agent('a/1', { kind: 'subagent', parentId: 'a', activity: 'done' }), agent('a/2', { kind: 'subagent', parentId: 'a' })];
  assert.deepEqual(announcements(prev, next, name), ['Mon a/1 is done', 'New sub-agent: Mon a/2']);
  assert.deepEqual(announcements([agent('a')], [agent('a', { activity: 'done' })]), ['a is done']);
});

test('the summary counts agents, waits and finishes', () => {
  assert.equal(summary([]), 'Lab with no agents');
  assert.equal(summary([agent('a')]), 'Lab with 1 agent');
  assert.equal(summary([agent('a', { activity: 'waiting' }), agent('b', { activity: 'done' }), agent('c')]), 'Lab with 3 agents: 1 waiting, 1 done');
});
