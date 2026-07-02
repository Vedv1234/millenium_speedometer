import { Trip } from '../types';
import { haversineM } from '../trip/geo';

/**
 * Effort/quality metrics derived from the speed series (features 6, 7, 8). Pure + testable.
 */

/** Fastest average speed sustained over any `windowSec` window (m/s). */
export function maxSustainedSpeed(trip: Trip, windowSec = 30): number {
  const r = trip.route;
  if (r.length < 2) return 0;
  const cum = [0];
  for (let i = 1; i < r.length; i++) cum.push(cum[i - 1] + haversineM(r[i - 1].lat, r[i - 1].lon, r[i].lat, r[i].lon));
  let best = 0;
  let lo = 0;
  for (let hi = 1; hi < r.length; hi++) {
    while ((r[hi].t - r[lo].t) / 1000 > windowSec && lo < hi - 1) lo++;
    const dtSec = (r[hi].t - r[lo].t) / 1000;
    if (dtSec >= windowSec * 0.8) best = Math.max(best, (cum[hi] - cum[lo]) / dtSec);
  }
  return best;
}

/** Seconds spent gently decelerating (coasting): accel in [-3, -0.2] m/s². */
export function coastingSeconds(trip: Trip): number {
  let sec = 0;
  for (let i = 1; i < trip.route.length; i++) {
    const dt = (trip.route[i].t - trip.route[i - 1].t) / 1000;
    if (dt <= 0) continue;
    const a = (trip.route[i].speedMps - trip.route[i - 1].speedMps) / dt;
    if (a <= -0.2 && a >= -3) sec += dt;
  }
  return Math.round(sec);
}

/** Mean absolute jerk (m/s³) — rate of change of acceleration; lower = smoother. */
export function averageJerk(trip: Trip): number {
  const accs: { t: number; a: number }[] = [];
  for (let i = 1; i < trip.route.length; i++) {
    const dt = (trip.route[i].t - trip.route[i - 1].t) / 1000;
    if (dt > 0) accs.push({ t: trip.route[i].t, a: (trip.route[i].speedMps - trip.route[i - 1].speedMps) / dt });
  }
  let sum = 0;
  let n = 0;
  for (let i = 1; i < accs.length; i++) {
    const dt = (accs[i].t - accs[i - 1].t) / 1000;
    if (dt > 0) {
      sum += Math.abs(accs[i].a - accs[i - 1].a) / dt;
      n++;
    }
  }
  return n ? +(sum / n).toFixed(3) : 0;
}
