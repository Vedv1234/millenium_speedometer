import type { TripSummary } from '../storage/trips';
import type { TransportMode } from '../types';

/**
 * Live "vs your last <mode> trip" comparison (feature 6). Pure + testable.
 */
export interface SessionVsLast {
  lastDistanceM: number;
  pct: number; // current as % of the last trip's distance
  message: string;
}

/** Distance of the most recent completed trip of a given mode (excludes a live id). */
export function lastDistanceOfMode(trips: TripSummary[], mode: TransportMode, excludeId?: string): number {
  const candidates = trips
    .filter((t) => t.mode === mode && t.id !== excludeId)
    .sort((a, b) => new Date(b.startedUtc).getTime() - new Date(a.startedUtc).getTime());
  return candidates.length ? candidates[0].distanceM : 0;
}

export function vsLastOfMode(currentDistanceM: number, lastDistanceM: number): SessionVsLast {
  if (lastDistanceM <= 0) return { lastDistanceM: 0, pct: 0, message: 'first of its kind' };
  const pct = Math.round((currentDistanceM / lastDistanceM) * 100);
  const message = pct >= 100 ? `past your last (${pct}%)` : `${pct}% of your last`;
  return { lastDistanceM, pct, message };
}
