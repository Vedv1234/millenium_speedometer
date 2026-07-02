/**
 * Output-distribution drift via Population Stability Index (round 87). A model whose output
 * distribution shifts away from a baseline (domain shift — e.g. a sign classifier seeing a new
 * country's signs, or depth in unfamiliar terrain) is silently degrading. PSI over binned outputs
 * flags it: <0.1 stable, 0.1–0.25 minor, >0.25 significant shift. Pure + testable; mirrored in
 * training/vision/perception_ops.py.
 */

/** PSI between a baseline and current distribution given matching bin counts. */
export function populationStabilityIndex(baseline: number[], current: number[]): number {
  const n = Math.min(baseline.length, current.length);
  const bSum = baseline.reduce((a, b) => a + b, 0) || 1;
  const cSum = current.reduce((a, b) => a + b, 0) || 1;
  let psi = 0;
  for (let i = 0; i < n; i++) {
    const b = Math.max(1e-6, baseline[i] / bSum);
    const c = Math.max(1e-6, current[i] / cSum);
    psi += (c - b) * Math.log(c / b);
  }
  return psi;
}

export type DriftLevel = 'stable' | 'minor' | 'significant';

export function driftLevel(psi: number): DriftLevel {
  if (psi > 0.25) return 'significant';
  if (psi > 0.1) return 'minor';
  return 'stable';
}

/**
 * Online drift tracker: accumulate a baseline histogram, then compare a rolling current histogram
 * to it. `bin` maps a scalar output (e.g. predicted class index or quantized value) to a bin.
 */
export class DriftTracker {
  private baseline: number[];
  private current: number[];
  private baselineN = 0;

  constructor(private readonly numBins: number, private readonly baselineTarget = 200) {
    this.baseline = new Array(numBins).fill(0);
    this.current = new Array(numBins).fill(0);
  }

  add(bin: number): void {
    const b = Math.min(this.numBins - 1, Math.max(0, bin | 0));
    if (this.baselineN < this.baselineTarget) {
      this.baseline[b]++;
      this.baselineN++;
    } else {
      this.current[b]++;
    }
  }

  get ready(): boolean {
    return this.baselineN >= this.baselineTarget && this.current.reduce((a, b) => a + b, 0) >= this.numBins;
  }

  psi(): number {
    return this.ready ? populationStabilityIndex(this.baseline, this.current) : 0;
  }

  level(): DriftLevel {
    return driftLevel(this.psi());
  }

  /** Roll the current window into a fresh comparison period. */
  rollCurrent(): void {
    this.current = new Array(this.numBins).fill(0);
  }
}
