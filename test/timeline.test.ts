import assert from 'node:assert/strict';
import { test } from 'node:test';
import { layoutTimeline, PX_PER_S } from '../src/core/timeline.ts';
import type { Action, AgentView } from '../src/shared/protocol.ts';

const T = 1_000_000;
const act = (t: number, ms?: number): Action => ({ tool: 'Read', detail: 'a.ts', activity: 'reading', t, ms });
const agent = (id: string, startedAt: number, history: Action[], parentId?: string): AgentView => ({
  id, sessionId: 's', parentId, depth: parentId ? 1 : 0, kind: parentId ? 'subagent' : 'orchestrator', title: id, activity: 'idle', maybeWaiting: false,
  todos: [], files: [], history, tokens: { output: 0, context: 0 }, startedAt, lastEventAt: startedAt, toolCount: 0, errorCount: 0, xp: 0, level: 1, tasks: [], toolsUsed: {}, activityMs: {},
});

test('lanes nest sub-agents under their parent and bars run from start to end, or to now', () => {
  const now = T + 100_000;
  const tl = layoutTimeline(
    [agent('kid', T + 10_000, [act(T + 20_000)], 'main'), agent('other', T + 5_000, []), agent('main', T, [act(T, 10_000)])],
    now,
    0,
  );
  assert.deepEqual(tl.lanes.map((l) => [l.agent.id, l.level]), [['main', 0], ['kid', 1], ['other', 0]]);
  assert.equal(tl.width, 100 * PX_PER_S, 'the scale follows the span from the oldest call to now');
  const [done] = tl.lanes[0]!.bars;
  assert.deepEqual([done!.x, done!.w, done!.running], [0, 10 * PX_PER_S, false]);
  const [running] = tl.lanes[1]!.bars;
  assert.deepEqual([running!.x, running!.w, running!.running], [20 * PX_PER_S, 80 * PX_PER_S, true]);
  assert.ok(tl.ticks.length > 1 && tl.ticks.every((k, i) => i === 0 || k.x - tl.ticks[i - 1]!.x >= 80), 'ticks stay apart');
});

test('a short span fills the minimum width and quick calls keep a visible width', () => {
  const tl = layoutTimeline([agent('main', T, [act(T, 0), act(T + 1000, 1000)])], T + 2000, 400);
  assert.equal(tl.width, 400);
  assert.deepEqual(tl.lanes[0]!.bars.map((b) => [b.x, b.w]), [[0, 2], [200, 200]]);
});
