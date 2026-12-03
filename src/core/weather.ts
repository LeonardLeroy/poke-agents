/** Weather in the lab windows, from the workload: rain while errors pile up, sun after green tests, sand during big searches. */
import type { AgentView } from '../shared/protocol.ts';
import { isTestRun } from './activity.ts';

export interface Weather {
  kind: 'clear' | 'rain' | 'sun' | 'sand';
  /** From 0 to 1. */
  strength: number;
}

/** Errors this recent make it rain once they pile up. */
const RAIN_MS = 3 * 60_000;
/** Recent errors for the heaviest rain. */
const DOWNPOUR = 6;
/** The sun shines this long after a green test run, fading; nothing older changes the weather. */
export const SUN_MS = 5 * 60_000;
/** Searches this recent count toward a sandstorm. */
const SAND_MS = 60_000;

/** Rain first, then sand, then sun. An action happens when it ends; a green run and an error at the same time count as fixed. */
export function weatherOf(agents: readonly AgentView[], now: number): Weather {
  let errors = 0;
  let lastError = -Infinity;
  let green = -Infinity;
  let searches = 0;
  let searching = 0;
  for (const agent of agents) {
    if (agent.activity === 'searching') searching++;
    for (const action of agent.history) {
      const end = action.t + (action.ms ?? 0);
      if (action.error) {
        lastError = Math.max(lastError, end);
        if (now - end <= RAIN_MS) errors++;
      } else if (action.ms !== undefined && isTestRun(action.tool, action.detail)) green = Math.max(green, end);
      if (action.activity === 'searching' && now - action.t <= SAND_MS) searches++;
    }
  }
  if (errors >= 2 && green < lastError) return { kind: 'rain', strength: Math.min(1, errors / DOWNPOUR) };
  if (searching >= 3 || searches >= 8) return { kind: 'sand', strength: Math.min(1, Math.max(searching / 5, searches / 16)) };
  if (green >= lastError && now - green < SUN_MS) return { kind: 'sun', strength: Math.min(1, 1 - (now - green) / SUN_MS) };
  return { kind: 'clear', strength: 0 };
}
