import assert from 'node:assert/strict';
import { test } from 'node:test';
import { sessionStats } from '../src/core/stats.ts';
import type { AgentView } from '../src/shared/protocol.ts';

const T = 1_700_000_000_000;

const agent = (patch: Partial<AgentView>): AgentView => ({
  id: 's1', sessionId: 's1', depth: 0, kind: 'orchestrator', title: 'Agent', activity: 'idle', maybeWaiting: false, todos: [], files: [], history: [],
  tokens: { output: 0, context: 0 }, startedAt: T, lastEventAt: T, toolCount: 0, errorCount: 0, toolsUsed: {}, activityMs: {}, xp: 0, level: 1, tasks: [],
  ...patch,
});

test('a session adds up its orchestrator and sub-agents', () => {
  const [s, ...rest] = sessionStats([
    agent({ title: 'Fix', model: 'model-x', lastEventAt: T + 60_000, toolCount: 3, errorCount: 1, tokens: { output: 100, context: 5000 }, toolsUsed: { Read: 2, Agent: 1 }, activityMs: { thinking: 4000, reading: 1000 } }),
    agent({ id: 's1/t1', kind: 'subagent', parentId: 's1', startedAt: T + 1000, lastEventAt: T + 90_000, doneAt: T + 90_000, toolCount: 4, errorCount: 2, tokens: { output: 50, context: 900 }, toolsUsed: { Read: 1, Bash: 3 }, activityMs: { running: 6000 } }),
    agent({ id: 's1/t2', kind: 'subagent', parentId: 's1', toolsUsed: { Grep: 1 }, toolCount: 1 }),
    agent({ id: 's2', sessionId: 's2', title: 'Other', lastEventAt: T + 10 }),
  ]);
  assert.deepEqual(s, {
    sessionId: 's1',
    title: 'Fix',
    model: 'model-x',
    startedAt: T,
    lastEventAt: T + 90_000,
    durationMs: 90_000,
    toolCalls: 8,
    tools: [{ tool: 'Bash', count: 3 }, { tool: 'Read', count: 3 }, { tool: 'Agent', count: 1 }, { tool: 'Grep', count: 1 }],
    activities: [{ activity: 'running', ms: 6000 }, { activity: 'thinking', ms: 4000 }, { activity: 'reading', ms: 1000 }],
    tokens: { output: 150, context: 5000 },
    errors: 3,
    subagents: { finished: 1, running: 1 },
  });
  assert.deepEqual(rest.map((r) => r.sessionId), ['s2']);
});

test('sub-agents without their orchestrator make no session', () => {
  assert.deepEqual(sessionStats([agent({ id: 's1/t1', kind: 'subagent' })]), []);
});
