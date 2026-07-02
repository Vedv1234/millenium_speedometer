import type { TripSummary } from '../storage/trips';

/**
 * Effort relative to your personal best for the mode (feature 6). Pure + testable.
 */
export interface EffortVsBest {
  pctOfBestAvg: number; // this trip's avg speed as % of your best avg for the mode
  pctOfBestMax: number; // this trip's top speed as % of your fastest ever for the mode
}

export function effortVsBest(trip: TripSummary, others: TripSummary[]): EffortVsBest {
  const sameMode = others.filter((t) => t.mode === trip.mode);
  const bestAvg = Math.max(trip.avgSpeedMps, ...sameMode.map((t) => t.avgSpeedMps), 0.0001);
  const bestMax = Math.max(trip.maxSpeedMps, ...sameMode.map((t) => t.maxSpeedMps), 0.0001);
  return {
    pctOfBestAvg: Math.round((trip.avgSpeedMps / bestAvg) * 100),
    pctOfBestMax: Math.round((trip.maxSpeedMps / bestMax) * 100),
  };
}
