import { Trip } from '../types';
import type { TripSummary } from '../storage/trips';

/**
 * Trip hilliness and its rank vs history (features 8, 9). Pure + testable.
 */

/** Climb metres per km for a trip (m/km). */
export function tripHilliness(trip: Pick<Trip, 'elevationGainM' | 'distanceM'>): number {
  const km = trip.distanceM / 1000;
  return km > 0 ? +(trip.elevationGainM / km).toFixed(1) : 0;
}

/**
 * Percentile rank (0–100) of this trip's hilliness among the supplied history.
 * 100 = hilliest ever. Returns 0 with no comparison data.
 */
export function hillinessRank(trip: TripSummary, others: TripSummary[]): number {
  const mine = tripHilliness(trip);
  const pool = others.filter((t) => t.distanceM > 0);
  if (pool.length === 0) return 0;
  const below = pool.filter((t) => tripHilliness(t) < mine).length;
  return Math.round((below / pool.length) * 100);
}
