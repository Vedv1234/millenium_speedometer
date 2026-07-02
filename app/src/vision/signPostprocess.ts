import { SIGN_MIN_CONFIDENCE, limitForIndex } from './signLabels';

/**
 * Post-processing for sign-classifier output (round 79). Mirror of
 * training/vision/postprocess.py: softmax, top-k, confidence gating, and temporal
 * multi-frame voting so a single misread frame can't flip the displayed sign. Pure.
 */
export function softmax(logits: number[], temperature = 1): number[] {
  const t = Math.max(1e-6, temperature);
  const scaled = logits.map((l) => l / t);
  const m = Math.max(...scaled);
  const exps = scaled.map((l) => Math.exp(l - m));
  const s = exps.reduce((a, b) => a + b, 0) || 1;
  return exps.map((e) => e / s);
}

export function topK(probs: number[], k = 3): { index: number; prob: number }[] {
  return probs
    .map((prob, index) => ({ index, prob }))
    .sort((a, b) => b.prob - a.prob)
    .slice(0, k);
}

/** argmax if it clears the confidence gate, else null (treat as "no detection"). */
export function confidentClass(probs: number[], minConf = SIGN_MIN_CONFIDENCE): number | null {
  if (probs.length === 0) return null;
  let best = 0;
  for (let i = 1; i < probs.length; i++) if (probs[i] > probs[best]) best = i;
  return probs[best] >= minConf ? best : null;
}

/**
 * Sliding-window majority vote over recent confident detections. Returns the stabilized
 * class index, or null until a class accumulates `minVotes` within the window.
 */
export class TemporalVoter {
  private history: number[] = [];
  constructor(
    private window = 5,
    private minVotes = 3,
    private minConf = SIGN_MIN_CONFIDENCE
  ) {}

  push(probs: number[]): number | null {
    const c = confidentClass(probs, this.minConf);
    if (c == null) return null;
    this.history.push(c);
    if (this.history.length > this.window) this.history.shift();
    const counts = new Map<number, number>();
    for (const v of this.history) counts.set(v, (counts.get(v) ?? 0) + 1);
    let winner = c;
    let max = 0;
    for (const [k, n] of counts) if (n > max) { max = n; winner = k; }
    return max >= this.minVotes ? winner : null;
  }

  reset(): void {
    this.history = [];
  }
}

/** Confident class → implied speed-limit value (or null). */
export function detectedLimit(probs: number[], minConf = SIGN_MIN_CONFIDENCE): number | null {
  const c = confidentClass(probs, minConf);
  return c != null ? limitForIndex(c) : null;
}
