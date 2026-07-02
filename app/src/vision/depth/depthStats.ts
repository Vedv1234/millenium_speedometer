/**
 * Robust statistics over a set of depth samples (round 82). Region depth (e.g. inside a lead-
 * vehicle box) is noisy and full of outliers (background bleeding in at the edges), so we use
 * percentile / median / trimmed-mean rather than a raw average. Pure + testable.
 */

/** Linear-interpolated percentile, p in [0,1]. Returns NaN for an empty input. */
export function percentile(values: number[], p: number): number {
  if (values.length === 0) return NaN;
  const sorted = [...values].sort((a, b) => a - b);
  const idx = Math.min(sorted.length - 1, Math.max(0, p * (sorted.length - 1)));
  const lo = Math.floor(idx);
  const hi = Math.ceil(idx);
  if (lo === hi) return sorted[lo];
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (idx - lo);
}

export function median(values: number[]): number {
  return percentile(values, 0.5);
}

/** Mean after dropping the lowest and highest `trimFrac` of values (outlier-robust). */
export function trimmedMean(values: number[], trimFrac = 0.1): number {
  if (values.length === 0) return NaN;
  const sorted = [...values].sort((a, b) => a - b);
  const k = Math.floor(sorted.length * Math.min(0.49, Math.max(0, trimFrac)));
  const slice = sorted.slice(k, sorted.length - k);
  const use = slice.length > 0 ? slice : sorted;
  return use.reduce((a, b) => a + b, 0) / use.length;
}

/** Fraction of values that fall within [min,max] (a validity / coverage measure). */
export function validFraction(values: number[], min = 0, max = Infinity): number {
  if (values.length === 0) return 0;
  let n = 0;
  for (const v of values) if (Number.isFinite(v) && v >= min && v <= max) n++;
  return n / values.length;
}
