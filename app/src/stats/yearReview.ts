import type { TripSummary } from '../storage/trips';

/**
 * Year-in-review summary (feature 1). Pure + testable.
 */
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export interface YearReview {
  year: number;
  trips: number;
  distanceM: number;
  durationMs: number;
  elevationGainM: number;
  topSpeedMps: number;
  activeDays: number;
  favoriteMode: string | null;
  busiestMonth: string | null;
  longestTripM: number;
}

export function yearInReview(trips: TripSummary[], year: number): YearReview {
  const inYear = trips.filter((t) => {
    const d = new Date(t.startedUtc);
    return !isNaN(d.getTime()) && d.getFullYear() === year;
  });
  const days = new Set<string>();
  const byMonth = new Array(12).fill(0);
  const byMode = new Map<string, number>();
  let distanceM = 0, durationMs = 0, elevationGainM = 0, topSpeedMps = 0, longestTripM = 0;
  for (const t of inYear) {
    const d = new Date(t.startedUtc);
    days.add(d.toDateString());
    byMonth[d.getMonth()] += t.distanceM;
    byMode.set(t.mode, (byMode.get(t.mode) ?? 0) + t.distanceM);
    distanceM += t.distanceM;
    durationMs += t.durationMs;
    elevationGainM += t.elevationGainM;
    topSpeedMps = Math.max(topSpeedMps, t.maxSpeedMps);
    longestTripM = Math.max(longestTripM, t.distanceM);
  }
  let favoriteMode: string | null = null, favMax = -1;
  for (const [m, v] of byMode) if (v > favMax) { favMax = v; favoriteMode = m; }
  let busiestIdx = -1, busiestMax = -1;
  byMonth.forEach((v, i) => { if (v > busiestMax) { busiestMax = v; busiestIdx = i; } });
  return {
    year,
    trips: inYear.length,
    distanceM: Math.round(distanceM),
    durationMs,
    elevationGainM: Math.round(elevationGainM),
    topSpeedMps: +topSpeedMps.toFixed(2),
    activeDays: days.size,
    favoriteMode,
    busiestMonth: inYear.length ? MONTHS[busiestIdx] : null,
    longestTripM: Math.round(longestTripM),
  };
}
