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

/** Draw cost and pace of the last frames, for the `perf` overlay of the dev harness. */
export class FrameStats {
  private readonly costs: number[] = [];
  private readonly times: number[] = [];
  private readonly size: number;

  constructor(size = 60) {
    this.size = size;
  }

  /** A frame drawn at `now` (ms) that took `cost` ms. */
  record(now: number, cost: number): void {
    this.costs.push(cost);
    this.times.push(now);
    if (this.costs.length > this.size) {
      this.costs.shift();
      this.times.shift();
    }
  }

  /** Mean and worst draw cost in ms, and frames per second, over the frames kept. */
  summary(): { avg: number; worst: number; fps: number } {
    const { costs, times } = this;
    const n = costs.length;
    const span = n > 1 ? times[n - 1]! - times[0]! : 0;
    return {
      avg: n ? costs.reduce((a, b) => a + b, 0) / n : 0,
      worst: n ? Math.max(...costs) : 0,
      fps: span > 0 ? ((n - 1) * 1000) / span : 0,
    };
  }
}
