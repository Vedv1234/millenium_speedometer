import { Trip } from '../types';

/**
 * Acceleration peaks and stop episodes (features 10, 11). Pure + testable.
 */
export interface AccelPeaks {
  maxAccelMps2: number;
  maxDecelMps2: number; // positive magnitude
}

export function peakAcceleration(trip: Trip): AccelPeaks {
  let maxAccel = 0;
  let maxDecel = 0;
  for (let i = 1; i < trip.route.length; i++) {
    const dt = (trip.route[i].t - trip.route[i - 1].t) / 1000;
    if (dt <= 0) continue;
    const a = (trip.route[i].speedMps - trip.route[i - 1].speedMps) / dt;
    if (a > maxAccel) maxAccel = a;
    if (-a > maxDecel) maxDecel = -a;
  }
  return { maxAccelMps2: +maxAccel.toFixed(2), maxDecelMps2: +maxDecel.toFixed(2) };
}

/** Longest single stop (seconds) where speed stayed under the moving threshold. */
export function longestStopSec(trip: Trip): number {
  let longest = 0;
  let runStart: number | null = null;
  for (const p of trip.route) {
    if (p.speedMps < 0.8) {
      if (runStart == null) runStart = p.t;
      longest = Math.max(longest, (p.t - runStart) / 1000);
    } else {
      runStart = null;
    }
  }
  return Math.round(longest);
}
