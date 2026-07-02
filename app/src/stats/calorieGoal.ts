import type { TripSummary } from '../storage/trips';
import { kcalPerMin } from './training';

/**
 * Estimated active calories burned in the last 7 days (feature 10). Pure + testable.
 *
 * Summaries don't store per-trip calories, so we estimate from the MET-based
 * kcal/min model using each trip's mode and average speed.
 */
const ACTIVE_MODES = new Set(['walk', 'run', 'bike']);

export function weeklyActiveCaloriesEst(trips: TripSummary[], weightKg = 70, now = Date.now()): number {
  const cutoff = now - 7 * 86400000;
  let kcal = 0;
  for (const t of trips) {
    if (!ACTIVE_MODES.has(t.mode)) continue;
    const d = new Date(t.startedUtc).getTime();
    if (isNaN(d) || d < cutoff) continue;
    const minutes = t.durationMs / 60000;
    kcal += kcalPerMin(t.mode, t.avgSpeedMps, weightKg) * minutes;
  }
  return Math.round(kcal);
}
