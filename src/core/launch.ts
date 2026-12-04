/**
 * Agents started from the + button: each launch waits for the first new orchestrator session of its folder,
 * which is then bound to the launch's terminal.
 */
import type { AgentView } from '../shared/protocol.ts';

/** A session must show up this soon after its launch to be bound to it. */
export const LAUNCH_MS = 3 * 60_000;
/** A session may carry timestamps this much older than the launch (clock skew, mtime granularity). */
export const SKEW_MS = 5_000;

export interface Launch<T> {
  terminal: T;
  /** Folder the terminal starts in; any folder when none. */
  cwd?: string;
  at: number;
  species?: number;
  shiny?: boolean;
  form?: string;
}

export interface Binding<T> {
  sessionId: string;
  launch: Launch<T>;
}

type Session = Pick<AgentView, 'id' | 'kind' | 'cwd' | 'startedAt'>;

/** Same folder whatever the separators, case or trailing slash. */
export const sameFolder = (a: string, b: string): boolean => {
  const norm = (p: string) => p.replace(/\\/g, '/').replace(/\/+$/, '').toLowerCase();
  return norm(a) === norm(b);
};

export class Launches<T> {
  private pending: Launch<T>[] = [];
  /** Session id to the terminal it runs in. */
  private readonly bound = new Map<string, T>();

  add(launch: Launch<T>): void {
    this.pending.push(launch);
  }

  /** Binds sessions started after a launch to the oldest launch waiting in their folder; returns the new bindings. */
  update(agents: readonly Session[], now: number): Binding<T>[] {
    this.pending = this.pending.filter((l) => now - l.at <= LAUNCH_MS);
    if (!this.pending.length) return [];
    const fresh = agents.filter((a) => a.kind === 'orchestrator' && !this.bound.has(a.id)).sort((a, b) => a.startedAt - b.startedAt);
    const out: Binding<T>[] = [];
    for (const a of fresh) {
      const i = this.pending.findIndex(
        (l) => a.startedAt >= l.at - SKEW_MS && (!l.cwd || (a.cwd !== undefined && sameFolder(l.cwd, a.cwd))),
      );
      if (i < 0) continue;
      const [launch] = this.pending.splice(i, 1);
      this.bound.set(a.id, launch!.terminal);
      out.push({ sessionId: a.id, launch: launch! });
    }
    return out;
  }

  terminalOf(sessionId: string): T | undefined {
    return this.bound.get(sessionId);
  }

  /** Forgets a closed terminal, waiting or bound. */
  closed(terminal: T): void {
    this.pending = this.pending.filter((l) => l.terminal !== terminal);
    for (const [id, t] of this.bound) if (t === terminal) this.bound.delete(id);
  }
}
