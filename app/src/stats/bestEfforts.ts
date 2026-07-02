import { RoutePoint, Trip } from '../types';
import { fastestForDistanceSec } from './bestSegment';

/**
 * Cross-trip best efforts (features 1, 2). Pure + testable.
 * Reuses the single-trip sliding-window from bestSegment over a set of routes.
 */
export interface BestEffort {
  distanceM: number;
  label: string;
  sec: number | null;
}

const DEFAULT_DISTANCES: { m: number; label: string }[] = [
  { m: 1000, label: '1 km' },
  { m: 5000, label: '5 km' },
  { m: 10000, label: '10 km' },
  { m: 21097, label: 'Half' },
];

/** Fastest time across all supplied routes for each target distance. */
export function bestEffortsAcrossTrips(routes: RoutePoint[][], distances = DEFAULT_DISTANCES): BestEffort[] {
  return distances.map(({ m, label }) => {
    let best: number | null = null;
    for (const route of routes) {
      const sec = fastestForDistanceSec({ route } as Trip, m);
      if (sec != null && (best == null || sec < best)) best = sec;
    }
    return { distanceM: m, label, sec: best };
  });
}
