/** Visual warning for an orchestrator whose context window is filling up. */

/** Tokens in a full context window, the usual size of the agent CLI's window. */
export const CONTEXT_WINDOW = 200_000;

/** Context load of an agent's latest message, from 0 (empty) to 1 (full). */
export const contextLoad = (context: number): number => Math.min(1, Math.max(0, context / CONTEXT_WINDOW));

/** Integer sprite scale: 1 while the window is under a third full, then 2 and 3. */
export const contextScale = (load: number): number => Math.min(3, 1 + Math.floor(Math.max(0, load) * 3));

/** Strength of the red cloud: 0 until the Pokémon first grows, 1 in a full window. */
export const contextAura = (load: number): number => Math.min(1, Math.max(0, load * 3 - 1) / 2);
