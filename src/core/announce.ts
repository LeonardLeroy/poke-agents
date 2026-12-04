/** Screen reader text: what changed between two agent snapshots, and a one-line summary of the lab. */
import type { AgentView } from '../shared/protocol.ts';

type Name = (agent: AgentView) => string;

const waits = (a: AgentView) => a.activity === 'waiting' || a.maybeWaiting;

/** Sentences worth saying aloud: an agent starts waiting for the user, finishes, or a sub-agent appears. */
export function announcements(prev: readonly AgentView[], next: readonly AgentView[], name: Name = (a) => a.title): string[] {
  const before = new Map(prev.map((a) => [a.id, a]));
  const out: string[] = [];
  for (const a of next) {
    const was = before.get(a.id);
    if (!was && a.kind === 'subagent' && a.activity !== 'done') out.push(`New sub-agent: ${name(a)}`);
    if (waits(a) && !(was && waits(was))) out.push(a.question ? `${name(a)} waits for you: ${a.question}` : `${name(a)} waits for you`);
    if (was && a.activity === 'done' && was.activity !== 'done') out.push(`${name(a)} is done`);
  }
  return out;
}

/** The lab canvas in words, e.g. "Lab with 3 agents: 1 waiting, 1 done". */
export function summary(agents: readonly AgentView[]): string {
  const n = agents.length;
  const waiting = agents.filter((a) => a.activity !== 'done' && waits(a)).length;
  const done = agents.filter((a) => a.activity === 'done').length;
  const parts = [waiting && `${waiting} waiting`, done && `${done} done`].filter(Boolean);
  const head = n ? `Lab with ${n} agent${n > 1 ? 's' : ''}` : 'Lab with no agents';
  return parts.length ? `${head}: ${parts.join(', ')}` : head;
}
