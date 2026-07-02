import type { TripSummary } from '../storage/trips';
import type { TransportMode } from '../types';

/**
 * Pace planning from history (features 2, 3). Pure + testable.
 */
function median(xs: number[]): number {
  if (xs.length === 0) return 0;
  const s = [...xs].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

/** Median average speed (m/s) per mode across the history. */
export function typicalSpeedByMode(trips: TripSummary[]): Record<string, number> {
  const buckets = new Map<string, number[]>();
  for (const t of trips) {
    if (t.avgSpeedMps <= 0) continue;
    const arr = buckets.get(t.mode) ?? [];
    arr.push(t.avgSpeedMps);
    buckets.set(t.mode, arr);
  }
  const out: Record<string, number> = {};
  for (const [m, arr] of buckets) out[m] = +median(arr).toFixed(2);
  return out;
}

/**
 * Predict the duration (ms) to cover a distance in a given mode at the user's typical
 * pace. Returns null if there's no history for that mode (feature 3).
 */
export function estimateTimeForDistance(trips: TripSummary[], mode: TransportMode, distanceKm: number): number | null {
  const typ = typicalSpeedByMode(trips)[mode];
  if (!typ || typ <= 0 || distanceKm <= 0) return null;
  return Math.round((distanceKm * 1000 / typ) * 1000);
}
