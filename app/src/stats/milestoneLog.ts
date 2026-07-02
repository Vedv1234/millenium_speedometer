import type { TripSummary } from '../storage/trips';

/**
 * Lifetime distance-milestone crossing log (feature 7). Pure + testable.
 * Replays trips in chronological order and records the date each `stepKm` milestone
 * of cumulative lifetime distance was first crossed.
 */
export interface MilestoneCrossing {
  km: number;
  date: string; // ISO start of the trip that crossed it
}

export function crossedMilestones(trips: TripSummary[], stepKm = 100, maxItems = 12): MilestoneCrossing[] {
  const sorted = trips
    .filter((t) => !isNaN(new Date(t.startedUtc).getTime()))
    .sort((a, b) => new Date(a.startedUtc).getTime() - new Date(b.startedUtc).getTime());
  const out: MilestoneCrossing[] = [];
  let cumKm = 0;
  let nextMs = stepKm;
  for (const t of sorted) {
    cumKm += t.distanceM / 1000;
    while (cumKm >= nextMs) {
      out.push({ km: nextMs, date: t.startedUtc });
      nextMs += stepKm;
    }
  }
  // most recent milestones first
  return out.slice(-maxItems).reverse();
}
