import type { Color } from 'chess.js';
import type { TimeControl } from '../config/timeControls';

const other = (c: Color): Color => (c === 'w' ? 'b' : 'w');

// Two-sided game clock with Fischer increment. Nothing runs until White's
// first move; then Black's clock starts.
export class Clock {
  private left: Record<Color, number>;
  private running: Color | null = null;
  private since = 0;

  constructor(
    readonly control: TimeControl,
    // Dev only: >1 makes time pass faster, for testing flags.
    private scale = 1,
  ) {
    this.left = { w: control.initialMs, b: control.initialMs };
  }

  get active(): Color | null {
    return this.running;
  }

  // Call after `mover` completes a move.
  press(mover: Color, now = performance.now()) {
    this.commit(now);
    this.left[mover] += this.control.incrementMs;
    this.running = other(mover);
    this.since = now;
  }

  stop(now = performance.now()) {
    this.commit(now);
    this.running = null;
  }

  remaining(color: Color, now = performance.now()): number {
    const base = this.left[color];
    if (this.running !== color) return base;
    return Math.max(0, base - (now - this.since) * this.scale);
  }

  flagged(now = performance.now()): Color | null {
    if (this.running && this.remaining(this.running, now) <= 0) return this.running;
    return null;
  }

  private commit(now: number) {
    if (!this.running) return;
    this.left[this.running] = this.remaining(this.running, now);
    this.since = now;
  }
}
