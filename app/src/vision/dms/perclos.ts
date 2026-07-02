/**
 * PERCLOS (round 84) — the percentage of time the eyes are closed over a sliding window, the
 * gold-standard validated drowsiness metric (PERCLOS > ~0.15 over a minute ⇒ impaired). We track
 * per-frame eye-closed duration weighted by inter-frame dt. Pure + testable.
 */
interface Sample {
  t: number;
  dt: number;
  closed: boolean;
}

export class Perclos {
  private samples: Sample[] = [];
  private lastT: number | null = null;

  constructor(private readonly windowMs = 60000, private readonly closedThreshold = 0.2) {}

  /** Feed the current EAR + timestamp; returns the current PERCLOS fraction [0,1]. */
  update(ear: number, t: number): number {
    const dt = this.lastT == null ? 0 : Math.max(0, t - this.lastT);
    this.lastT = t;
    this.samples.push({ t, dt, closed: ear < this.closedThreshold });
    const cutoff = t - this.windowMs;
    while (this.samples.length && this.samples[0].t < cutoff) this.samples.shift();
    return this.value();
  }

  value(): number {
    let total = 0;
    let closed = 0;
    for (const s of this.samples) {
      total += s.dt;
      if (s.closed) closed += s.dt;
    }
    return total > 0 ? closed / total : 0;
  }

  reset(): void {
    this.samples = [];
    this.lastT = null;
  }
}
