/**
 * Temporal flow smoothing & consistency (round 83). The dominant ego-flow is noisy frame-to-frame,
 * so an EMA stabilizes the derived speed; `flowConsistency` compares consecutive flows (direction +
 * magnitude) as a confidence/jitter cue. Pure + testable.
 */
import { Flow } from './lucasKanade';

export class FlowEma {
  private state: Flow | null = null;
  constructor(private readonly alpha = 0.5) {}

  update(f: Flow): Flow {
    const a = Math.min(1, Math.max(0, this.alpha));
    if (!this.state) this.state = { ...f };
    else {
      this.state.u += a * (f.u - this.state.u);
      this.state.v += a * (f.v - this.state.v);
    }
    return { ...this.state };
  }

  reset(): void {
    this.state = null;
  }
}

/**
 * Consistency in [0,1] between two flows: cosine of the angle between them, weighted down when
 * magnitudes differ a lot. 1 = identical direction & magnitude; 0 = opposed or one is zero.
 */
export function flowConsistency(prev: Flow, cur: Flow): number {
  const mp = Math.hypot(prev.u, prev.v);
  const mc = Math.hypot(cur.u, cur.v);
  if (mp < 1e-6 || mc < 1e-6) return 0;
  const cos = (prev.u * cur.u + prev.v * cur.v) / (mp * mc);
  const magRatio = Math.min(mp, mc) / Math.max(mp, mc);
  return Math.max(0, cos) * magRatio;
}
