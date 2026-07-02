import type { TripSummary } from '../storage/trips';

/**
 * Active-minutes tracking vs the WHO 150-min/week guideline (features 6, 7).
 * Pure + testable. Only active modes (walk/run/bike) count.
 */
const ACTIVE_MODES = new Set(['walk', 'run', 'bike']);

/** Minutes of active-mode moving time in the last 7 days. */
export function weeklyActiveMinutes(trips: TripSummary[], now = Date.now()): number {
  const cutoff = now - 7 * 86400000;
  let ms = 0;
  for (const t of trips) {
    if (!ACTIVE_MODES.has(t.mode)) continue;
    const d = new Date(t.startedUtc).getTime();
    if (!isNaN(d) && d >= cutoff) ms += t.durationMs;
  }
  return Math.round(ms / 60000);
}

/** Progress (0..1) toward a weekly active-minutes goal. */
export function activeMinutesGoalPct(trips: TripSummary[], goalMin = 150, now = Date.now()): number {
  if (goalMin <= 0) return 0;
  return +Math.min(1, weeklyActiveMinutes(trips, now) / goalMin).toFixed(3);
}
