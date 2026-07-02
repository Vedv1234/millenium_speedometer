import { Trip } from '../types';

/**
 * Altitude extremes and net change (feature 8). Pure + testable. Returns null fields when
 * the device reported no altitude.
 */
export interface AltitudeStats {
  maxM: number | null;
  minM: number | null;
  netM: number | null; // end - start
}

export function altitudeStats(trip: Trip): AltitudeStats {
  const alts = trip.route.map((p) => p.alt).filter((a): a is number => a != null);
  if (alts.length === 0) return { maxM: null, minM: null, netM: null };
  const firstAlt = trip.route.find((p) => p.alt != null)?.alt ?? null;
  const lastAlt = [...trip.route].reverse().find((p) => p.alt != null)?.alt ?? null;
  return {
    maxM: Math.max(...alts),
    minM: Math.min(...alts),
    netM: firstAlt != null && lastAlt != null ? +(lastAlt - firstAlt).toFixed(1) : null,
  };
}
