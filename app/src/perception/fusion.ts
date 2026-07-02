/**
 * Multi-source late fusion (round 87). Several sources estimate the same quantity — speed (GPS,
 * IMU dead-reckoning, visual odometry), the posted limit (sign vs map), collision distance (depth
 * vs box growth). This fuses them: numeric by inverse-variance / confidence weighting, categorical
 * by confidence-weighted vote. Generalizes round-83 `voFusion`. Pure + testable.
 */
export interface Estimate {
  value: number;
  confidence: number; // 0..1; treated as 1/variance proxy
}

/** Confidence-weighted mean of numeric estimates; null if no confident source. */
export function fuseNumeric(estimates: Estimate[]): number | null {
  let wSum = 0;
  let acc = 0;
  for (const e of estimates) {
    const w = Math.min(1, Math.max(0, e.confidence));
    if (w <= 0 || !Number.isFinite(e.value)) continue;
    acc += w * e.value;
    wSum += w;
  }
  return wSum > 0 ? acc / wSum : null;
}

/**
 * Inverse-variance fusion: each source carries a variance; the fused estimate weights by 1/σ² and
 * the fused variance is 1/Σ(1/σ²). Returns value + variance, or null if none valid.
 */
export function fuseInverseVariance(values: number[], variances: number[]): { value: number; variance: number } | null {
  let wSum = 0;
  let acc = 0;
  const n = Math.min(values.length, variances.length);
  for (let i = 0; i < n; i++) {
    if (!Number.isFinite(values[i]) || variances[i] <= 0) continue;
    const w = 1 / variances[i];
    acc += w * values[i];
    wSum += w;
  }
  return wSum > 0 ? { value: acc / wSum, variance: 1 / wSum } : null;
}

export interface CategoricalVote<T> {
  label: T;
  confidence: number;
}

/** Confidence-weighted categorical vote; returns the winning label + its summed weight share. */
export function fuseCategorical<T>(votes: CategoricalVote<T>[]): { label: T; confidence: number } | null {
  const tally = new Map<T, number>();
  let total = 0;
  for (const v of votes) {
    const w = Math.min(1, Math.max(0, v.confidence));
    if (w <= 0) continue;
    tally.set(v.label, (tally.get(v.label) ?? 0) + w);
    total += w;
  }
  if (total <= 0) return null;
  let best: T | null = null;
  let bestW = 0;
  for (const [label, w] of tally) {
    if (w > bestW) {
      bestW = w;
      best = label;
    }
  }
  return best == null ? null : { label: best, confidence: bestW / total };
}
