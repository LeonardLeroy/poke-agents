/** Statistics of a session: its orchestrator and every sub-agent it spawned, finished ones included. */
import type { Activity, AgentView } from '../shared/protocol.ts';

export interface SessionStats {
  sessionId: string;
  title: string;
  model?: string;
  startedAt: number;
  lastEventAt: number;
  durationMs: number;
  toolCalls: number;
  /** Most used first. */
  tools: { tool: string; count: number }[];
  /** Longest first. */
  activities: { activity: Activity; ms: number }[];
  /** Output tokens of every agent; context of the orchestrator's latest message. */
  tokens: { output: number; context: number };
  errors: number;
  subagents: { finished: number; running: number };
}

const sorted = <K extends string>(counts: Map<K, number>): [K, number][] => [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));

function add<K extends string>(into: Map<K, number>, from: Partial<Record<K, number>>): void {
  for (const [k, v] of Object.entries(from) as [K, number | undefined][]) if (v) into.set(k, (into.get(k) ?? 0) + v);
}

/** One entry per session with an orchestrator, most recently active first. */
export function sessionStats(agents: readonly AgentView[]): SessionStats[] {
  const out: SessionStats[] = [];
  for (const o of agents) {
    if (o.kind !== 'orchestrator') continue;
    const team = agents.filter((a) => a.sessionId === o.sessionId);
    const tools = new Map<string, number>();
    const activities = new Map<Activity, number>();
    for (const a of team) {
      add(tools, a.toolsUsed);
      add(activities, a.activityMs);
    }
    const subs = team.filter((a) => a.kind === 'subagent');
    const startedAt = Math.min(...team.map((a) => a.startedAt));
    const lastEventAt = Math.max(...team.map((a) => a.lastEventAt));
    out.push({
      sessionId: o.sessionId,
      title: o.title,
      ...(o.model ? { model: o.model } : {}),
      startedAt,
      lastEventAt,
      durationMs: lastEventAt - startedAt,
      toolCalls: team.reduce((n, a) => n + a.toolCount, 0),
      tools: sorted(tools).map(([tool, count]) => ({ tool, count })),
      activities: sorted(activities).map(([activity, ms]) => ({ activity, ms })),
      tokens: { output: team.reduce((n, a) => n + a.tokens.output, 0), context: o.tokens.context },
      errors: team.reduce((n, a) => n + a.errorCount, 0),
      subagents: { finished: subs.filter((a) => a.doneAt !== undefined).length, running: subs.filter((a) => a.doneAt === undefined).length },
    });
  }
  return out.sort((a, b) => b.lastEventAt - a.lastEventAt);
}

/** The exported file: the statistics of every session, with the time they were taken. */
export const statsJson = (sessions: SessionStats[], now: number): string => `${JSON.stringify({ exportedAt: new Date(now).toISOString(), sessions }, null, 2)}\n`;
