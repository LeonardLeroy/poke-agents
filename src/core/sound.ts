/** Sound cue rules, free of WebAudio: which cue may play now, and when an agent starts waiting. */

export type Cue = 'spawn' | 'recall' | 'waiting' | 'levelUp';

/** The same cue plays at most once per this many ms, and no more than MAX_PER_SECOND cues overall. */
export const CUE_GAP_MS = 150;
export const MAX_PER_SECOND = 4;

interface Waiter {
  activity: string;
  maybeWaiting?: boolean;
}

/** Keeps a big team spawning at once pleasant: drops cues that come too close together. */
export class CueGate {
  private readonly last = new Map<Cue, number>();
  private recent: number[] = [];

  allow(cue: Cue, now: number): boolean {
    this.recent = this.recent.filter((t) => now - t < 1000);
    const last = this.last.get(cue);
    if (this.recent.length >= MAX_PER_SECOND || (last !== undefined && now - last < CUE_GAP_MS)) return false;
    this.last.set(cue, now);
    this.recent.push(now);
    return true;
  }
}

export const isWaiting = (agent: Waiter): boolean => agent.activity === 'waiting' || agent.maybeWaiting === true;

/** True once per waiting episode: the moment an agent starts waiting for the user. */
export const startedWaiting = (was: boolean, agent: Waiter): boolean => !was && isWaiting(agent);
