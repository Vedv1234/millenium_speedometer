import { Trip } from '../types';
import { haversineM } from '../trip/geo';

/**
 * Fastest contiguous coverage of a target distance (features 3 & 6). A sliding window over
 * the route finds the minimum time to cover `targetM` metres — the basis for "best km" and
 * distance PRs (fastest 1k/5k/10k). Returns seconds, or null if the trip is shorter. Pure.
 */
export function fastestForDistanceSec(trip: Trip, targetM: number): number | null {
  const r = trip.route;
  if (r.length < 2) return null;
  // Cumulative distance at each point.
  const cum = [0];
  for (let i = 1; i < r.length; i++) cum.push(cum[i - 1] + haversineM(r[i - 1].lat, r[i - 1].lon, r[i].lat, r[i].lon));
  if (cum[cum.length - 1] < targetM) return null;

  let best = Infinity;
  let lo = 0;
  for (let hi = 1; hi < r.length; hi++) {
    while (cum[hi] - cum[lo] >= targetM) {
      best = Math.min(best, (r[hi].t - r[lo].t) / 1000);
      lo++;
    }
  }
  return best === Infinity ? null : best;
}

/** Best km (fastest 1000 m) in display unit distance. */
export function bestUnitSec(trip: Trip, unitM: number): number | null {
  return fastestForDistanceSec(trip, unitM);
}

/** Distance personal records within a single trip: fastest 1k/5k/10k seconds (or null). */
export function distancePRs(trip: Trip): { d: number; sec: number | null }[] {
  return [1000, 5000, 10000].map((d) => ({ d, sec: fastestForDistanceSec(trip, d) }));
}
