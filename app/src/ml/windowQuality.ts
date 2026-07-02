import { CHANNELS } from './normalize';
import { windowStats } from './features';

/**
 * Training-window quality gate (round 77). Garbage windows poison the learning loop, so
 * before a window is queued for upload we score it and reject obviously bad ones: NaN/Inf,
 * a stuck/flatlined sensor, clipped/saturated accelerometer, or impossibly large values.
 * Pure + testable — keeps the dataset clean so retraining actually improves the model.
 */
export interface QualityResult {
  score: number; // 0..1, higher = cleaner
  accept: boolean;
  reasons: string[]; // why it was penalized / rejected
}

const ACCEL_CLIP_MS2 = 156; // ~16g — beyond a phone IMU's plausible range
const GYRO_CLIP_RADS = 35; // ~2000 deg/s

export function windowQuality(rawWindow: Float32Array): QualityResult {
  const reasons: string[] = [];
  let score = 1;

  // 1. Finite values only.
  for (let i = 0; i < rawWindow.length; i++) {
    if (!Number.isFinite(rawWindow[i])) {
      return { score: 0, accept: false, reasons: ['non-finite values'] };
    }
  }

  const s = windowStats(rawWindow);

  // 2. Flatline: a real moving sensor always has some accel variance; a stuck sensor
  //    reads constant. (Genuinely "still" windows are fine — they still have noise.)
  const allFlat = s.std.every((v) => v < 1e-4);
  if (allFlat) {
    reasons.push('flatlined sensor');
    score -= 0.6;
  }

  // 3. Clipping/saturation: count samples at the rails.
  let clipped = 0;
  const n = Math.floor(rawWindow.length / CHANNELS);
  for (let i = 0; i < n; i++) {
    const b = i * CHANNELS;
    if (Math.abs(rawWindow[b]) > ACCEL_CLIP_MS2 || Math.abs(rawWindow[b + 1]) > ACCEL_CLIP_MS2 || Math.abs(rawWindow[b + 2]) > ACCEL_CLIP_MS2) clipped++;
    if (Math.abs(rawWindow[b + 3]) > GYRO_CLIP_RADS || Math.abs(rawWindow[b + 4]) > GYRO_CLIP_RADS || Math.abs(rawWindow[b + 5]) > GYRO_CLIP_RADS) clipped++;
  }
  const clipFrac = clipped / n;
  if (clipFrac > 0.02) {
    reasons.push(`clipping ${(clipFrac * 100).toFixed(0)}%`);
    score -= Math.min(0.7, clipFrac * 5);
  }

  // 4. Gravity sanity: a phone at rest reads ~9.8 m/s^2 total accel. A mean far from that
  //    suggests a miscalibrated/unit-wrong stream.
  if (s.accMagMean < 3 || s.accMagMean > 30) {
    reasons.push('implausible accel magnitude');
    score -= 0.4;
  }

  score = Math.max(0, Math.min(1, score));
  return { score, accept: score >= 0.5, reasons };
}
