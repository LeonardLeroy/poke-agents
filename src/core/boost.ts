/** Mega boost: an orchestrator running a large team at once glows until the team shrinks. */

/** Sub-agents running at once that start the boost. */
export const BOOST_AT = 3;
/** The team must stay smaller this long before the boost ends, so a count hovering at the threshold does not flicker. */
export const BOOST_HOLD_MS = 2500;

interface Member {
  sessionId: string;
  kind: 'orchestrator' | 'subagent';
  activity: string;
}

/** Sub-agents of a session still at work, nested ones included. */
export const runningTeam = (agents: readonly Member[], sessionId: string): number =>
  agents.filter((a) => a.sessionId === sessionId && a.kind === 'subagent' && a.activity !== 'done').length;

/** Boosted since `since`; `lowAt` is when the team last fell below the threshold. */
export interface Boost {
  since: number;
  lowAt?: number;
}

/** The boost after one more look at the team size: undefined while off. */
export function nextBoost(was: Boost | undefined, running: number, now: number): Boost | undefined {
  if (running >= BOOST_AT) return was && was.lowAt === undefined ? was : { since: was?.since ?? now };
  if (!was) return undefined;
  const lowAt = was.lowAt ?? now;
  return now - lowAt >= BOOST_HOLD_MS ? undefined : { since: was.since, lowAt };
}
