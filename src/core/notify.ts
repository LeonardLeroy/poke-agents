/** Which agents to tell the user about: once per waiting episode, guessed waits only once they last. */

/** A guessed wait (no hooks) is notified only after a minute of silence: a guess is often a long run, an exact wait is notified at once. */
export const GUESS_NOTIFY_MS = 60_000;

interface Waiter {
  id: string;
  activity: string;
  maybeWaiting?: boolean;
  lastEventAt: number;
}

export class WaitNotifier {
  private readonly notified = new Set<string>();

  /** The agents that started waiting since the last call; an agent that moves on may be notified again later. */
  due<A extends Waiter>(agents: readonly A[], now: number): A[] {
    const out: A[] = [];
    const waiting = new Set<string>();
    for (const a of agents) {
      const confirmed = a.activity === 'waiting';
      if (!confirmed && !a.maybeWaiting) continue;
      waiting.add(a.id);
      if (this.notified.has(a.id) || (!confirmed && now - a.lastEventAt < GUESS_NOTIFY_MS)) continue;
      this.notified.add(a.id);
      out.push(a);
    }
    for (const id of this.notified) if (!waiting.has(id)) this.notified.delete(id);
    return out;
  }
}
