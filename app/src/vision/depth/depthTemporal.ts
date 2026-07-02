/**
 * Temporal depth smoothing (round 82). Per-pixel EMA over the depth maps stabilizes a flickery
 * monocular prediction (same idea as the round-81 mask EMA), and `depthStability` reports how
 * much the depth changed frame-to-frame — a confidence cue and a "scene changed" trigger for
 * re-running scale calibration. Pure + testable.
 */
import { DepthMap } from './depthMap';

export class DepthEma {
  private state: Float32Array | null = null;
  constructor(private readonly alpha = 0.4) {}

  update(d: DepthMap): DepthMap {
    const a = Math.min(1, Math.max(0, this.alpha));
    if (!this.state || this.state.length !== d.data.length) {
      this.state = new Float32Array(d.data);
    } else {
      for (let i = 0; i < d.data.length; i++) this.state[i] += a * (d.data[i] - this.state[i]);
    }
    return { width: d.width, height: d.height, data: new Float32Array(this.state), metric: d.metric };
  }

  reset(): void {
    this.state = null;
  }
}

/**
 * Fraction of pixels whose depth is within `relTol` (relative) of the previous frame — 1 means
 * the depth is stable. Useful as a confidence gate before acting on a collision warning.
 */
export function depthStability(prev: DepthMap, cur: DepthMap, relTol = 0.1): number {
  const n = Math.min(prev.data.length, cur.data.length);
  if (n === 0) return 1;
  let same = 0;
  for (let i = 0; i < n; i++) {
    const a = prev.data[i];
    const b = cur.data[i];
    const denom = Math.max(1e-6, Math.abs(a));
    if (Math.abs(a - b) / denom <= relTol) same++;
  }
  return same / n;
}
