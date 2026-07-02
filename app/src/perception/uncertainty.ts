/**
 * Uncertainty helpers (round 87). Categorical (Shannon) entropy quantifies how unsure a softmax
 * head is; combining independent confidences (noisy-OR / product) tells the fusion layer how much
 * to trust a derived conclusion. Pure + testable.
 */

/** Shannon entropy of a probability vector, in bits. */
export function entropy(probs: number[]): number {
  let h = 0;
  for (const p of probs) if (p > 0) h -= p * Math.log2(p);
  return h;
}

/** Entropy normalized to [0,1] by log2(#classes); 0 = certain, 1 = uniform. */
export function normalizedEntropy(probs: number[]): number {
  if (probs.length <= 1) return 0;
  return entropy(probs) / Math.log2(probs.length);
}

/** Confidence from a probability vector = 1 − normalized entropy. */
export function confidenceFromProbs(probs: number[]): number {
  return 1 - normalizedEntropy(probs);
}

/** Noisy-OR combination of independent "hazard present" probabilities. */
export function noisyOr(probs: number[]): number {
  let prod = 1;
  for (const p of probs) prod *= 1 - Math.min(1, Math.max(0, p));
  return 1 - prod;
}

/** Product (AND) of independent confidences. */
export function combineAnd(confidences: number[]): number {
  return confidences.reduce((acc, c) => acc * Math.min(1, Math.max(0, c)), 1);
}
