/**
 * Multi-head temporal smoothing (round 85). Scene labels shouldn't flicker frame-to-frame, so we
 * EMA each head's probability vector over time and take the smoothed argmax — the multi-head
 * analogue of the round-79 temporal voter. Pure + testable.
 */
import { HeadResult } from './multiHead';

export class SceneVoter {
  private state = new Map<string, number[]>();
  constructor(private readonly alpha = 0.3) {}

  /** Blend the new per-head probabilities and return the smoothed argmax per head. */
  update(heads: HeadResult[]): HeadResult[] {
    const a = Math.min(1, Math.max(0, this.alpha));
    return heads.map((h) => {
      if (h.probs.length === 0) return h; // heuristic result with no probs → pass through
      const prev = this.state.get(h.name);
      const next = prev && prev.length === h.probs.length ? prev.map((p, i) => p + a * (h.probs[i] - p)) : [...h.probs];
      this.state.set(h.name, next);
      let best = 0;
      for (let i = 1; i < next.length; i++) if (next[i] > next[best]) best = i;
      return { ...h, classIndex: best, confidence: next[best], probs: next };
    });
  }

  reset(): void {
    this.state.clear();
  }
}
