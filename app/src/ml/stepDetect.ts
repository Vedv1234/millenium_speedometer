import { SAMPLE_RATE_HZ } from './normalize';

/**
 * Peak-based step detection (round 78). Complements the autocorrelation cadence estimate:
 * counts individual foot-strikes as local maxima of the (mean-removed) accel-magnitude
 * signal above an adaptive threshold, with a refractory period so one strike isn't double
 * counted. Distance ≈ steps × stride. Pure + testable.
 */
export interface StepResult {
  steps: number;
  indices: number[];
  cadenceSpm: number; // implied by the detected step intervals over the window
}

export function detectSteps(
  accelMag: number[],
  sampleRate = SAMPLE_RATE_HZ,
  opts: { minIntervalSec?: number; thresholdK?: number } = {}
): StepResult {
  const n = accelMag.length;
  if (n < 3) return { steps: 0, indices: [], cadenceSpm: 0 };
  const mean = accelMag.reduce((a, b) => a + b, 0) / n;
  const std = Math.sqrt(accelMag.reduce((a, b) => a + (b - mean) ** 2, 0) / n);
  const k = opts.thresholdK ?? 0.5;
  const threshold = mean + k * std;
  const refractory = Math.max(1, Math.round((opts.minIntervalSec ?? 0.25) * sampleRate));

  const indices: number[] = [];
  let lastPeak = -Infinity;
  for (let i = 1; i < n - 1; i++) {
    if (
      accelMag[i] > threshold &&
      accelMag[i] >= accelMag[i - 1] &&
      accelMag[i] > accelMag[i + 1] &&
      i - lastPeak >= refractory
    ) {
      indices.push(i);
      lastPeak = i;
    }
  }
  let cadenceSpm = 0;
  if (indices.length >= 2) {
    let sumDt = 0;
    for (let i = 1; i < indices.length; i++) sumDt += (indices[i] - indices[i - 1]) / sampleRate;
    const meanDt = sumDt / (indices.length - 1);
    cadenceSpm = meanDt > 0 ? 60 / meanDt : 0;
  }
  return { steps: indices.length, indices, cadenceSpm };
}
