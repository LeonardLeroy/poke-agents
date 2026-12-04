/** Layout of the timeline: one lane per agent, a bar per tool call, time running left to right. */
import type { Action, AgentView } from '../shared/protocol.ts';

/** Horizontal scale: pixels per second of work. */
export const PX_PER_S = 8;
/** Bars stay this wide at least, so quick calls still show. */
const MIN_BAR = 2;
/** Tick spacings to pick from, in ms; the first one far enough apart wins. */
const STEPS = [1, 5, 10, 30, 60, 300, 600, 1800, 3600].map((s) => s * 1000);
const MIN_TICK_PX = 80;

export interface Bar {
  action: Action;
  x: number;
  w: number;
  /** Still running: no result yet. */
  running: boolean;
}

export interface Lane {
  agent: AgentView;
  level: number;
  bars: Bar[];
}

export interface Timeline {
  start: number;
  width: number;
  lanes: Lane[];
  ticks: { t: number; x: number }[];
}

/** Children grouped under their parent, roots first. */
export function tree(agents: AgentView[]): { agent: AgentView; level: number }[] {
  const kids = new Map<string | undefined, AgentView[]>();
  const ids = new Set(agents.map((a) => a.id));
  for (const a of agents) {
    const parent = a.parentId && ids.has(a.parentId) ? a.parentId : undefined;
    kids.set(parent, [...(kids.get(parent) ?? []), a]);
  }
  const out: { agent: AgentView; level: number }[] = [];
  const walk = (parent: string | undefined, level: number) => {
    for (const a of (kids.get(parent) ?? []).sort((x, y) => x.startedAt - y.startedAt)) {
      out.push({ agent: a, level });
      walk(a.id, level + 1);
    }
  };
  walk(undefined, 0);
  return out;
}

/** A call without a result runs until the agent finished or its turn ended after it, else until now. */
function endOf(agent: AgentView, action: Action, now: number): number {
  if (action.ms !== undefined) return action.t + action.ms;
  if (agent.doneAt !== undefined && agent.doneAt >= action.t) return agent.doneAt;
  if (agent.turnEndedAt !== undefined && agent.turnEndedAt >= action.t) return agent.turnEndedAt;
  return now;
}

/** Lays the kept calls of every agent out from the oldest one to now, at least `minWidth` wide. */
export function layoutTimeline(agents: AgentView[], now: number, minWidth: number): Timeline {
  const start = Math.min(now, ...agents.flatMap((a) => a.history.map((h) => h.t)));
  const span = Math.max(1, now - start);
  const width = Math.max(minWidth, Math.ceil((span / 1000) * PX_PER_S));
  const x = (t: number) => ((t - start) / span) * width;
  const lanes = tree(agents).map(({ agent, level }) => ({
    agent,
    level,
    bars: agent.history.map((action) => ({
      action,
      x: x(action.t),
      w: Math.max(MIN_BAR, x(endOf(agent, action, now)) - x(action.t)),
      running: action.ms === undefined && endOf(agent, action, now) === now,
    })),
  }));
  const step = STEPS.find((s) => (s / span) * width >= MIN_TICK_PX) ?? STEPS.at(-1)!;
  const ticks = [];
  for (let t = Math.ceil(start / step) * step; t <= now; t += step) ticks.push({ t, x: x(t) });
  return { start, width, lanes, ticks };
}
