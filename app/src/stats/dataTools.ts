import type { TripSummary } from '../storage/trips';

/**
 * Data-management helpers (features 8, 9, 10). Pure + testable.
 */

/** Pairs of trips that look like duplicates (near-identical start time + distance). */
export interface DuplicatePair {
  a: string;
  b: string;
}

export function findDuplicateTrips(trips: TripSummary[], toleranceMs = 60000, distTolFrac = 0.02): DuplicatePair[] {
  const sorted = [...trips].sort((x, y) => new Date(x.startedUtc).getTime() - new Date(y.startedUtc).getTime());
  const out: DuplicatePair[] = [];
  for (let i = 0; i < sorted.length; i++) {
    for (let j = i + 1; j < sorted.length; j++) {
      const dt = Math.abs(new Date(sorted[j].startedUtc).getTime() - new Date(sorted[i].startedUtc).getTime());
      if (dt > toleranceMs) break; // sorted by time → no further matches
      const maxD = Math.max(sorted[i].distanceM, sorted[j].distanceM, 1);
      const distDiff = Math.abs(sorted[i].distanceM - sorted[j].distanceM) / maxD;
      if (distDiff <= distTolFrac) out.push({ a: sorted[i].id, b: sorted[j].id });
    }
  }
  return out;
}

/**
 * Rough on-device storage footprint estimate. Routes aren't in the summary, so we
 * approximate ~1 GPS point/second at ~60 bytes/point plus summary overhead.
 */
export function estimateStorageBytes(trips: TripSummary[]): number {
  let bytes = 0;
  for (const t of trips) {
    const points = Math.max(1, Math.round(t.durationMs / 1000));
    bytes += points * 60 + 300; // route points + summary/metadata
  }
  return bytes;
}

export interface RestGaps {
  longestGapDays: number;
  restDaysLast30: number;
}

/** Longest gap (days) between consecutive trips, and rest days in the last 30. */
export function restGaps(trips: TripSummary[], now = Date.now()): RestGaps {
  const times = trips
    .map((t) => new Date(t.startedUtc).getTime())
    .filter((t) => !isNaN(t))
    .sort((a, b) => a - b);
  let longest = 0;
  for (let i = 1; i < times.length; i++) {
    const gap = (times[i] - times[i - 1]) / 86400000;
    if (gap > longest) longest = gap;
  }
  const activeDays = new Set(
    times.filter((t) => t >= now - 30 * 86400000).map((t) => new Date(t).toDateString())
  ).size;
  return { longestGapDays: Math.floor(longest), restDaysLast30: Math.max(0, 30 - activeDays) };
}
