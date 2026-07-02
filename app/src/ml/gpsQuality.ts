import { GpsFix } from '../types';
import { haversineM } from '../trip/geo';

/**
 * GPS quality control (round 78). Raw fixes occasionally "teleport" (urban multipath) or
 * arrive with huge accuracy values. Feeding those to the fusion as ground truth corrupts
 * both the Kalman state and the ML residual/bias learning. These pure checks let the
 * estimator reject or down-weight bad fixes. Pure + testable.
 */

/** Speed (m/s) implied by the displacement between two fixes. */
export function positionSpeedMps(a: GpsFix, b: GpsFix): number {
  const dt = (b.t - a.t) / 1000;
  if (dt <= 0) return 0;
  return haversineM(a.lat, a.lon, b.lat, b.lon) / dt;
}

/**
 * A fix is an outlier if the displacement from the previous fix implies a speed far above
 * what's physically plausible for the fastest mode (default ~70 m/s ≈ 250 km/h).
 */
export function isGpsOutlier(prev: GpsFix, next: GpsFix, maxSpeedMps = 70): boolean {
  return positionSpeedMps(prev, next) > maxSpeedMps;
}

/** Map horizontal accuracy (m) to a 0..1 trust weight; lower accuracy value = more trust. */
export function accuracyWeight(accuracyM: number | null, goodM = 8, badM = 50): number {
  const a = accuracyM ?? badM;
  if (a <= goodM) return 1;
  if (a >= badM) return 0;
  return 1 - (a - goodM) / (badM - goodM);
}

/**
 * Consistency between Doppler speed and position-derived speed. Returns the absolute
 * difference (m/s) and whether they agree within tolerance — a cross-check that catches a
 * stuck Doppler reading or a position glitch.
 */
export function dopplerConsistency(
  doppler: number | null,
  positionSpeed: number,
  tolMps = 3
): { diff: number; agrees: boolean } {
  if (doppler == null) return { diff: Infinity, agrees: false };
  const diff = Math.abs(doppler - positionSpeed);
  return { diff, agrees: diff <= tolMps };
}
