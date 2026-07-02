import { Trip } from '../types';
import { tripEnergyKJ } from './cycling';
import { steadinessIndex } from './quality';
import { negativeSplit } from './negativeSplit';

/**
 * Efficiency, grading and "epic" detection (features 6–9). Pure + testable.
 */

/** Distance (km) per megajoule of mechanical energy — higher = more efficient. */
export function speedEfficiencyKmPerMJ(trip: Trip, massKg = 80): number {
  const mj = tripEnergyKJ(trip, massKg) / 1000;
  return mj > 0 ? +((trip.distanceM / 1000) / mj).toFixed(2) : 0;
}

/** Letter grade for pacing quality from steadiness + negative split. */
export function paceGrade(trip: Trip): string {
  let score = steadinessIndex(trip); // 0..100
  if (negativeSplit(trip).negative) score += 10; // reward finishing strong
  if (score >= 90) return 'A';
  if (score >= 75) return 'B';
  if (score >= 60) return 'C';
  if (score >= 45) return 'D';
  return 'F';
}

export type EpicTier = 'none' | 'big' | 'epic';

/** Flags long + climby efforts (feature 8). */
export function epicTier(trip: Trip): EpicTier {
  const km = trip.distanceM / 1000;
  if (km >= 50 && trip.elevationGainM >= 1000) return 'epic';
  if (km >= 25 && trip.elevationGainM >= 400) return 'big';
  return 'none';
}

/**
 * Average seconds to recover to 80% of pre-stop speed after each stop (feature 9).
 * Lower = quicker re-acceleration. Returns 0 if no stop→go transitions.
 */
export function speedRecoveryAfterStops(trip: Trip): number {
  const r = trip.route;
  const recoveries: number[] = [];
  let i = 1;
  while (i < r.length) {
    // find a stop
    if (r[i].speedMps < 0.8) {
      // look back for pre-stop speed
      let pre = 0;
      for (let k = i - 1; k >= 0; k--) {
        if (r[k].speedMps >= 0.8) { pre = r[k].speedMps; break; }
      }
      // advance to next move and time to reach 80% of pre
      let j = i;
      while (j < r.length && r[j].speedMps < 0.8) j++;
      const goStart = j < r.length ? r[j].t : null;
      if (pre > 0 && goStart != null) {
        while (j < r.length && r[j].speedMps < 0.8 * pre) j++;
        if (j < r.length) recoveries.push((r[j].t - goStart) / 1000);
      }
      i = Math.max(j, i + 1);
    } else i++;
  }
  return recoveries.length ? +(recoveries.reduce((a, b) => a + b, 0) / recoveries.length).toFixed(1) : 0;
}
