/** Screen reader text: what changed between two agent snapshots, and a one-line summary of the lab. */
import type { AgentView } from '../shared/protocol.ts';
import { tr, trn } from './i18n.ts';

type Name = (agent: AgentView) => string;

const waits = (a: AgentView) => a.activity === 'waiting' || a.maybeWaiting;

/** Sentences worth saying aloud: an agent starts waiting for the user, finishes, or a sub-agent appears. */
export function announcements(prev: readonly AgentView[], next: readonly AgentView[], name: Name = (a) => a.title): string[] {
  const before = new Map(prev.map((a) => [a.id, a]));
  const out: string[] = [];
  for (const a of next) {
    const was = before.get(a.id);
    if (!was && a.kind === 'subagent' && a.activity !== 'done') out.push(tr('New sub-agent: {name}', { name: name(a) }));
    if (waits(a) && !(was && waits(was))) out.push(a.question ? tr('{name} waits for you: {question}', { name: name(a), question: a.question }) : tr('{name} waits for you', { name: name(a) }));
    if (was && a.activity === 'done' && was.activity !== 'done') out.push(tr('{name} is done', { name: name(a) }));
  }
  return out;
}

/** The lab canvas in words, e.g. "Lab with 3 agents: 1 waiting, 1 done". */
export function summary(agents: readonly AgentView[]): string {
  const n = agents.length;
  const waiting = agents.filter((a) => a.activity !== 'done' && waits(a)).length;
  const done = agents.filter((a) => a.activity === 'done').length;
  const parts = [waiting && tr('{n} waiting', { n: waiting }), done && tr('{n} done', { n: done })].filter(Boolean);
  const head = n ? trn(n, 'Lab with {n} agent', 'Lab with {n} agents') : tr('Lab with no agents');
  return parts.length ? `${head}: ${parts.join(', ')}` : head;
}
