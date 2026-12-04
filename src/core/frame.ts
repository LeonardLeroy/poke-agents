/** Paces a render loop and hands out the time step, so a pause never turns into a jump. */
export class FrameClock {
  private last?: number;
  private frame: number;

  constructor(fps: number) {
    this.frame = 1000 / fps;
  }

  /** Changes the pace from the next frame; the step stays the time since the last one, so nothing jumps. */
  rate(fps: number): void {
    this.frame = 1000 / fps;
  }

  /** Seconds to step at `now` (ms), or undefined when too soon. The first frame after a reset steps one frame. */
  tick(now: number): number | undefined {
    const { last, frame } = this;
    if (last !== undefined && now - last < frame - 2) return undefined;
    this.last = now;
    return Math.min(0.1, (last === undefined ? frame : now - last) / 1000);
  }

  /** Forgets the last frame, as after the loop was paused. */
  reset(): void {
    this.last = undefined;
  }
}
