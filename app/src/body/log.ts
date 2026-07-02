/**
 * Body-metrics log analysis (features 1–8). Pure + testable.
 */
export interface BodyEntry {
  t: number; // ms epoch
  weightKg: number;
  restingHr?: number;
}

/** Most recent entry's weight, or 0 if none. */
export function latestWeight(entries: BodyEntry[]): number {
  if (entries.length === 0) return 0;
  return [...entries].sort((a, b) => b.t - a.t)[0].weightKg;
}

/** Weight change (kg) over the last `days` (latest minus the closest entry ≥ window ago). */
export function weightChange(entries: BodyEntry[], days = 30, now = Date.now()): number {
  if (entries.length < 2) return 0;
  const sorted = [...entries].sort((a, b) => a.t - b.t);
  const latest = sorted[sorted.length - 1];
  const cutoff = now - days * 86400000;
  // earliest entry at/after the cutoff (fall back to the first entry)
  const ref = sorted.find((e) => e.t >= cutoff) ?? sorted[0];
  return +(latest.weightKg - ref.weightKg).toFixed(1);
}

/** Least-squares weight trend in kg/week. */
export function weightTrendSlope(entries: BodyEntry[]): number {
  if (entries.length < 3) return 0;
  const sorted = [...entries].sort((a, b) => a.t - b.t);
  const t0 = sorted[0].t;
  const xs = sorted.map((e) => (e.t - t0) / 86400000); // days
  const ys = sorted.map((e) => e.weightKg);
  const n = xs.length;
  const mx = xs.reduce((a, b) => a + b, 0) / n;
  const my = ys.reduce((a, b) => a + b, 0) / n;
  let num = 0, den = 0;
  for (let i = 0; i < n; i++) { num += (xs[i] - mx) * (ys[i] - my); den += (xs[i] - mx) ** 2; }
  const perDay = den > 0 ? num / den : 0;
  return +(perDay * 7).toFixed(2);
}

/** Trailing moving-average weight over the most recent `window` entries. */
export function movingAvgWeight(entries: BodyEntry[], window = 7): number {
  if (entries.length === 0) return 0;
  const sorted = [...entries].sort((a, b) => a.t - b.t).slice(-window);
  return +(sorted.reduce((s, e) => s + e.weightKg, 0) / sorted.length).toFixed(1);
}

/** Downsampled weight series (oldest→newest) for a sparkline. */
export function weightSparkline(entries: BodyEntry[], n = 20): number[] {
  const sorted = [...entries].sort((a, b) => a.t - b.t).map((e) => e.weightKg);
  if (sorted.length <= n) return sorted.map((v) => +v.toFixed(1));
  const out: number[] = [];
  const bucket = sorted.length / n;
  for (let i = 0; i < n; i++) out.push(+sorted[Math.min(sorted.length - 1, Math.floor(i * bucket))].toFixed(1));
  return out;
}

export function bmi(weightKg: number, heightCm: number): number {
  if (weightKg <= 0 || heightCm <= 0) return 0;
  const m = heightCm / 100;
  return +(weightKg / (m * m)).toFixed(1);
}

export function bmiCategory(value: number): string {
  if (value <= 0) return '—';
  if (value < 18.5) return 'underweight';
  if (value < 25) return 'healthy';
  if (value < 30) return 'overweight';
  return 'obese';
}

/** Effective mass for power/energy calcs: latest logged weight, else the fallback. */
export function effectiveMassKg(entries: BodyEntry[], fallbackKg: number): number {
  const w = latestWeight(entries);
  return w > 0 ? w : fallbackKg;
}
