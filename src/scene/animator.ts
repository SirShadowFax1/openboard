// Small tween runner driven by the render loop. finishAll() jumps every
// running tween to its end, which is how motion is skipped.

export type Ease = (t: number) => number;

export const ease = {
  linear: (t: number) => t,
  inQuad: (t: number) => t * t,
  outQuad: (t: number) => t * (2 - t),
  outCubic: (t: number) => 1 - Math.pow(1 - t, 3),
  inOutCubic: (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  inOutSine: (t: number) => -(Math.cos(Math.PI * t) - 1) / 2,
};

interface Tween {
  elapsed: number;
  duration: number;
  ease: Ease;
  step: (k: number) => void;
  resolve: () => void;
}

export class Animator {
  private tweens = new Set<Tween>();
  // Multiplies every duration. 0 makes motion instant (reduced motion).
  speed = 1;

  get busy() {
    return this.tweens.size > 0;
  }

  tween(duration: number, step: (k: number) => void, e: Ease = ease.inOutCubic): Promise<void> {
    return new Promise((resolve) => {
      const d = this.skipping ? 0 : duration * this.speed;
      if (d <= 0) {
        step(1);
        resolve();
        return;
      }
      step(0);
      this.tweens.add({ elapsed: 0, duration: d, ease: e, step, resolve });
    });
  }

  wait(duration: number): Promise<void> {
    return this.tween(duration, () => {}, ease.linear);
  }

  update(dt: number) {
    for (const t of [...this.tweens]) {
      t.elapsed += dt;
      const k = Math.min(1, t.elapsed / t.duration);
      t.step(t.ease(k));
      if (k >= 1) {
        this.tweens.delete(t);
        t.resolve();
      }
    }
  }

  finishAll() {
    // Finishing a tween lets the next step of a sequence start in a microtask.
    // Those steps also run instantly until the next macrotask.
    this.skipping = true;
    for (const t of [...this.tweens]) {
      t.step(t.ease(1));
      this.tweens.delete(t);
      t.resolve();
    }
    clearTimeout(this.skipTimer);
    this.skipTimer = setTimeout(() => (this.skipping = false), 0);
  }

  private skipping = false;
  private skipTimer: ReturnType<typeof setTimeout> | undefined;
}
