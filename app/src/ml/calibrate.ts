/**
 * Probability-calibration helpers shared by the heuristic classifier and confidence
 * gating (round 77). Pure + testable.
 */

/** Temperature-scaled softmax. T>1 softens (less overconfident), T<1 sharpens. */
export function softmax(logits: number[], temperature = 1): number[] {
  const T = Math.max(1e-6, temperature);
  const scaled = logits.map((l) => l / T);
  const max = Math.max(...scaled);
  const exps = scaled.map((l) => Math.exp(l - max));
  const sum = exps.reduce((a, b) => a + b, 0) || 1;
  return exps.map((e) => e / sum);
}

/** Top-1 minus top-2 probability — a robust confidence/ambiguity signal. */
export function topMargin(probs: number[]): number {
  if (probs.length < 2) return probs[0] ?? 0;
  const sorted = [...probs].sort((a, b) => b - a);
  return sorted[0] - sorted[1];
}

/** Normalized Shannon entropy (0 = certain, 1 = uniform). High entropy = unreliable. */
export function normalizedEntropy(probs: number[]): number {
  const k = probs.length;
  if (k <= 1) return 0;
  let h = 0;
  for (const p of probs) if (p > 0) h -= p * Math.log(p);
  return h / Math.log(k);
}

/** argmax index of a probability/score vector. */
export function argmax(v: number[]): number {
  let best = 0;
  for (let i = 1; i < v.length; i++) if (v[i] > v[best]) best = i;
  return best;
}
