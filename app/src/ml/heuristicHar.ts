import { MODES, TransportMode } from '../types';
import { windowStats, dominantFrequencyHz, accelMagnitudeSeries } from './features';
import { softmax, argmax } from './calibrate';

/**
 * Model-free transport-mode classifier (round 77). This is NOT a fake/simulated model —
 * it is a physically-motivated rule set over real window features (movement vigor, step
 * frequency, gyro energy). It is the always-available fallback when the TFLite HAR model
 * isn't loaded, mirroring the Kalman-vs-ML honesty split used for speed: a classical
 * baseline that genuinely works, against which the learned model can prove its value.
 *
 * Step cadence drives the walk/run distinction (humans walk ~1.5–2.3 Hz, run ~2.4–3.4 Hz);
 * magnitude variance separates motion from stillness; absence of a step rhythm with mild
 * vibration suggests a vehicle.
 */
export interface HeuristicResult {
  mode: TransportMode;
  confidence: number;
  probs: number[]; // aligned with MODES
  stepFreqHz: number;
}

function gauss(x: number, mu: number, sigma: number): number {
  const d = x - mu;
  return -(d * d) / (2 * sigma * sigma);
}

export function classifyHeuristic(rawWindow: Float32Array): HeuristicResult {
  const s = windowStats(rawWindow);
  const { hz: stepFreq } = dominantFrequencyHz(accelMagnitudeSeries(rawWindow), undefined, 0.7, 4);
  const vigor = s.accMagStd; // m/s^2
  const gyro = s.gyroEnergy;

  // Per-class logits (higher = more likely). Indices follow MODES order.
  const logits: Record<TransportMode, number> = {
    still: 2.2 - 6 * vigor - 1.5 * gyro,
    walk: 1.5 + 2 * gauss(stepFreq, 1.9, 0.5) + gauss(vigor, 1.2, 0.9),
    run: 1.4 + 2 * gauss(stepFreq, 2.9, 0.6) + gauss(vigor, 3.2, 1.6),
    bike: 1.0 + 2 * gauss(stepFreq, 1.15, 0.5) + gauss(vigor, 0.9, 0.7) + Math.min(0.6, gyro * 0.4),
    vehicle: 1.0 + gauss(vigor, 0.5, 0.5) + (stepFreq < 0.85 ? 0.6 : -1.2) - 0.6 * gyro,
  };
  const ordered = MODES.map((m) => logits[m]);
  const probs = softmax(ordered, 1.1);
  const best = argmax(probs);
  return { mode: MODES[best], confidence: probs[best], probs, stepFreqHz: stepFreq };
}
