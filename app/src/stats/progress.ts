import type { TripSummary } from '../storage/trips';

/**
 * Progress/comparison helpers (features 11, 12, 13). Pure + testable.
 */

/** Metres remaining to the next round odometer milestone (default every 100 km). */
export function distanceToNextMilestone(totalM: number, stepM = 100000): { nextM: number; remainingM: number } {
  const nextM = (Math.floor(totalM / stepM) + 1) * stepM;
  return { nextM, remainingM: nextM - totalM };
}

export interface WeekOverWeek {
  thisWeekM: number;
  lastWeekM: number;
  deltaPct: number; // vs last week
}

export function weekOverWeek(trips: TripSummary[], now = Date.now()): WeekOverWeek {
  const wk = 7 * 86400000;
  const inRange = (lo: number, hi: number) =>
    trips.filter((t) => {
      const ts = new Date(t.startedUtc).getTime();
      return ts >= now - hi && ts < now - lo;
    }).reduce((s, t) => s + t.distanceM, 0);
  const thisWeekM = inRange(0, wk);
  const lastWeekM = inRange(wk, 2 * wk);
  const deltaPct = lastWeekM > 0 ? Math.round(((thisWeekM - lastWeekM) / lastWeekM) * 100) : thisWeekM > 0 ? 100 : 0;
  return { thisWeekM, lastWeekM, deltaPct };
}

/** The weekday (0=Sun) with the most total distance, or null if no trips. */
export function mostActiveWeekday(trips: TripSummary[]): number | null {
  if (trips.length === 0) return null;
  const byDay = new Array(7).fill(0);
  for (const t of trips) byDay[new Date(t.startedUtc).getDay()] += t.distanceM;
  let best = 0;
  for (let i = 1; i < 7; i++) if (byDay[i] > byDay[best]) best = i;
  return byDay[best] > 0 ? best : null;
}
