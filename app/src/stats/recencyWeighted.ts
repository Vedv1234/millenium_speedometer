import type { TripSummary } from '../storage/trips';
import type { TransportMode } from '../types';

/**
 * Recency-weighted average speed (feature 5). Pure + testable.
 * Recent trips count more via exponential decay with the given half-life (days), so it
 * tracks current form better than a flat average.
 */
export function recencyWeightedAvgSpeed(trips: TripSummary[], mode: TransportMode, halfLifeDays = 30, now = Date.now()): number {
  const lambda = Math.log(2) / halfLifeDays;
  let wSum = 0, vSum = 0;
  for (const t of trips) {
    if (t.mode !== mode || t.avgSpeedMps <= 0) continue;
    const ageDays = (now - new Date(t.startedUtc).getTime()) / 86400000;
    if (ageDays < 0) continue;
    const w = Math.exp(-lambda * ageDays);
    wSum += w;
    vSum += w * t.avgSpeedMps;
  }
  return wSum > 0 ? +(vSum / wSum).toFixed(2) : 0;
}
