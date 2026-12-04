import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BOOST_HOLD_MS, nextBoost, runningTeam } from '../src/core/boost.ts';

const sub = (sessionId: string, activity = 'reading') => ({ sessionId, kind: 'subagent' as const, activity });

test('the running team counts the session sub-agents at work, nested ones included', () => {
  const agents = [{ sessionId: 's', kind: 'orchestrator' as const, activity: 'delegating' }, sub('s'), sub('s', 'done'), sub('s', 'thinking'), sub('other')];
  assert.equal(runningTeam(agents, 's'), 2);
});

test('three running sub-agents start the boost, a short dip keeps it', () => {
  assert.equal(nextBoost(undefined, 2, 0), undefined);
  const on = nextBoost(undefined, 3, 100);
  assert.deepEqual(on, { since: 100 });
  const dip = nextBoost(on, 2, 200);
  assert.deepEqual(dip, { since: 100, lowAt: 200 });
  assert.deepEqual(nextBoost(dip, 2, 200 + BOOST_HOLD_MS - 1), { since: 100, lowAt: 200 });
  assert.deepEqual(nextBoost(dip, 3, 300), { since: 100 }, 'back up: same boost, no new burst');
});

test('the boost ends once the team stays small for the hold time', () => {
  const dip = nextBoost({ since: 0 }, 1, 1000);
  assert.equal(nextBoost(dip, 1, 1000 + BOOST_HOLD_MS), undefined);
});
