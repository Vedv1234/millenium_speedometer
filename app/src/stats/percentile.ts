import type { TripSummary } from '../storage/trips';

/**
 * Rank a trip's metric against the history (feature 4). Pure + testable.
 */
export type RankMetric = 'distanceM' | 'maxSpeedMps' | 'avgSpeedMps' | 'durationMs' | 'elevationGainM';

/** Percentile (0–100) of this trip's metric among the pool (100 = best/highest). */
export function metricPercentile(trip: TripSummary, others: TripSummary[], metric: RankMetric): number {
  const pool = others.filter((t) => t.id !== trip.id);
  if (pool.length === 0) return 100;
  const v = trip[metric];
  const below = pool.filter((t) => (t[metric] as number) < v).length;
  return Math.round((below / pool.length) * 100);
}
