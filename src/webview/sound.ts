/** Original chiptune blips, synthesized with WebAudio on one lazily created context. */
import { type Cue, CueGate } from '../core/sound.ts';

/** One note: start offset and length in seconds, frequency in Hz, and the oscillator shape. */
type Note = readonly [at: number, len: number, hz: number, wave: OscillatorType];

const MASTER = 0.08;
const NOTES: Record<Cue, readonly Note[]> = {
  spawn: [[0, 0.07, 523, 'square'], [0.06, 0.1, 784, 'square']],
  recall: [[0, 0.06, 698, 'triangle'], [0.05, 0.06, 523, 'triangle'], [0.1, 0.12, 349, 'triangle']],
  waiting: [[0, 0.16, 659, 'triangle'], [0.14, 0.26, 988, 'triangle']],
  levelUp: [[0, 0.07, 440, 'square'], [0.07, 0.07, 554, 'square'], [0.14, 0.07, 659, 'square'], [0.21, 0.07, 880, 'square'], [0.3, 0.2, 1319, 'triangle']],
};

const gate = new CueGate();
let ctx: AudioContext | undefined;
let master: GainNode | undefined;

/** Turned on by the setting; cues are ignored while off. */
export const sound = { on: false };

function context(): AudioContext | undefined {
  if (!ctx && typeof AudioContext !== 'undefined') {
    ctx = new AudioContext();
    master = ctx.createGain();
    master.gain.value = MASTER;
    master.connect(ctx.destination);
  }
  return ctx;
}

/** Call from a click: browsers only start audio after a user gesture. */
export function unlockSound(): void {
  void context()?.resume();
}

export function play(cue: Cue, now: number): void {
  if (!sound.on || !gate.allow(cue, now)) return;
  const c = context();
  if (!c || !master) return;
  if (c.state === 'suspended') void c.resume();
  const t0 = c.currentTime + 0.01;
  for (const [at, len, hz, wave] of NOTES[cue]) {
    const osc = c.createOscillator();
    const env = c.createGain();
    osc.type = wave;
    osc.frequency.value = hz;
    // quick attack, then a decay to silence so notes never click
    env.gain.setValueAtTime(0.0001, t0 + at);
    env.gain.linearRampToValueAtTime(1, t0 + at + 0.008);
    env.gain.exponentialRampToValueAtTime(0.0001, t0 + at + len);
    osc.connect(env).connect(master);
    osc.start(t0 + at);
    osc.stop(t0 + at + len + 0.02);
  }
}
