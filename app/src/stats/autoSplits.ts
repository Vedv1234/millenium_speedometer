import { Trip } from '../types';
import { haversineM } from '../trip/geo';

export interface AutoSplit {
  index: number; // 1-based km/mi number
  elapsedMs: number; // time at the end of this split
  paceSecPerUnit: number; // seconds taken for this split
}

/**
 * Automatic per-km/mi splits with per-split pace (feature 6). Walks the route summing
 * great-circle distance and emits a split each time a whole unit is crossed. Pure + testable.
 */
export function computeAutoSplits(trip: Trip, unitM: number): AutoSplit[] {
  const splits: AutoSplit[] = [];
  let cumM = 0;
  let nextBoundary = unitM;
  let lastSplitT = trip.route[0]?.t ?? 0;
  let index = 0;

  for (let i = 1; i < trip.route.length; i++) {
    const a = trip.route[i - 1];
    const b = trip.route[i];
    cumM += haversineM(a.lat, a.lon, b.lat, b.lon);
    while (cumM >= nextBoundary) {
      index++;
      // Interpolate the crossing time within this segment.
      const segStart = cumM - haversineM(a.lat, a.lon, b.lat, b.lon);
      const frac = (nextBoundary - segStart) / Math.max(1e-6, cumM - segStart);
      const crossT = a.t + (b.t - a.t) * frac;
      splits.push({ index, elapsedMs: crossT - trip.route[0].t, paceSecPerUnit: (crossT - lastSplitT) / 1000 });
      lastSplitT = crossT;
      nextBoundary += unitM;
    }
  }
  return splits;
}
