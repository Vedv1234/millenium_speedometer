import { Trip } from '../types';

/**
 * Vehicle range estimation (feature 7). Pure + testable.
 */
export interface RangeEstimate {
  usedPct: number; // % of full-tank/charge range consumed by this trip
  remainingKm: number; // estimated remaining range after this trip
}

/**
 * Estimate range used by a trip against a configured full-tank/charge range (km).
 * Returns zeros when range isn't configured.
 */
export function tripRange(trip: Trip, tankRangeKm: number): RangeEstimate {
  if (tankRangeKm <= 0) return { usedPct: 0, remainingKm: 0 };
  const km = trip.distanceM / 1000;
  const usedPct = Math.min(100, +((km / tankRangeKm) * 100).toFixed(1));
  const remainingKm = +Math.max(0, tankRangeKm - km).toFixed(1);
  return { usedPct, remainingKm };
}
