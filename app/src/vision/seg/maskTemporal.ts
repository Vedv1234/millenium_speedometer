/**
 * Temporal mask smoothing (round 81). Per-pixel exponential moving average over the class
 * probability maps stabilizes a flickery frame-by-frame segmentation (the video analogue of
 * the round-79 temporal voter / round-80 EMA box). `maskStability` reports how much the label
 * mask changed between frames — a cheap confidence/quality signal. Pure + testable.
 */
import { ProbMap, LabelMask } from './mask';

export class MaskEma {
  private state: Float32Array | null = null;
  constructor(private readonly alpha = 0.4) {}

  /** Blend the new prob map into the running average and return the smoothed map. alpha→1 = no smoothing. */
  update(p: ProbMap): ProbMap {
    const a = Math.min(1, Math.max(0, this.alpha));
    if (!this.state || this.state.length !== p.data.length) {
      this.state = new Float32Array(p.data);
    } else {
      for (let i = 0; i < p.data.length; i++) this.state[i] += a * (p.data[i] - this.state[i]);
    }
    return { width: p.width, height: p.height, channels: p.channels, data: new Float32Array(this.state) };
  }

  reset(): void {
    this.state = null;
  }
}

/** Fraction of pixels whose class label is unchanged between two masks (1 = identical). */
export function maskStability(prev: LabelMask, cur: LabelMask): number {
  const n = Math.min(prev.data.length, cur.data.length);
  if (n === 0) return 1;
  let same = 0;
  for (let i = 0; i < n; i++) if (prev.data[i] === cur.data[i]) same++;
  return same / n;
}
