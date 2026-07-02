import { TransportMode } from '../types';

/**
 * Online stride-length personalization (round 77). When GPS is healthy we know both
 * distance covered and step count over an interval, so stride length = distance/steps is
 * directly observable. We track it with an exponential moving average — genuine per-user
 * online learning — then use it to convert cadence into a speed estimate during GPS
 * dropouts (cadence-based dead-reckoning genuinely works for walking/running). Pure.
 */

/** Anthropometric prior used until enough GPS-supervised samples accumulate. */
export function defaultStrideLengthM(heightCm: number, mode: TransportMode): number {
  const h = heightCm > 0 ? heightCm / 100 : 1.7;
  // Walking ~0.41*height; running stride longer.
  const base = mode === 'run' ? 0.65 : 0.41;
  return h * base;
}

export class StrideCalibrator {
  private stride: number;
  private samples = 0;
  private readonly alpha: number;

  constructor(initialStrideM = 0.75, alpha = 0.2) {
    this.stride = initialStrideM;
    this.alpha = Math.min(1, Math.max(0.01, alpha));
  }

  get strideLengthM(): number {
    return this.stride;
  }
  get sampleCount(): number {
    return this.samples;
  }

  /**
   * Update from a GPS-supervised interval. Ignores implausible observations (steps<=0 or
   * stride outside 0.2–2.5 m) so a bad GPS burst can't poison the estimate.
   */
  update(distanceM: number, steps: number): boolean {
    if (steps <= 0 || distanceM <= 0) return false;
    const observed = distanceM / steps;
    if (observed < 0.2 || observed > 2.5) return false;
    // Faster convergence for the first few samples, then steady EMA.
    const a = this.samples < 5 ? Math.max(this.alpha, 1 / (this.samples + 1)) : this.alpha;
    this.stride = this.stride + a * (observed - this.stride);
    this.samples++;
    return true;
  }

  /** Speed (m/s) from cadence in steps/min using the learned stride length. */
  speedFromCadence(spm: number): number {
    return Math.max(0, (this.stride * spm) / 60);
  }

  reset(strideM = 0.75): void {
    this.stride = strideM;
    this.samples = 0;
  }
}
