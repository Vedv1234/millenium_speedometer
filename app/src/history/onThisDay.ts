import type { TripSummary } from '../storage/trips';

/**
 * "On this day", anniversaries and year-over-year history (features 1–7). Pure + testable.
 */

/** Trips from the same calendar day (month+date) in previous years, newest year first. */
export function onThisDay(trips: TripSummary[], now = Date.now()): TripSummary[] {
  const ref = new Date(now);
  return trips
    .filter((t) => {
      const d = new Date(t.startedUtc);
      return !isNaN(d.getTime()) && d.getMonth() === ref.getMonth() && d.getDate() === ref.getDate() && d.getFullYear() < ref.getFullYear();
    })
    .sort((a, b) => new Date(b.startedUtc).getTime() - new Date(a.startedUtc).getTime());
}

/** Aggregate of the on-this-day trips. */
export function onThisDayStats(trips: TripSummary[], now = Date.now()): { count: number; distanceM: number } {
  const list = onThisDay(trips, now);
  return { count: list.length, distanceM: Math.round(list.reduce((s, t) => s + t.distanceM, 0)) };
}

/** Date (ms) of the earliest trip, or null. */
export function firstTripDate(trips: TripSummary[]): number | null {
  let earliest = Infinity;
  for (const t of trips) {
    const d = new Date(t.startedUtc).getTime();
    if (!isNaN(d) && d < earliest) earliest = d;
  }
  return earliest === Infinity ? null : earliest;
}

/** Whole days since the first recorded trip. */
export function daysSinceFirstTrip(trips: TripSummary[], now = Date.now()): number {
  const first = firstTripDate(trips);
  return first == null ? 0 : Math.floor((now - first) / 86400000);
}

/**
 * If today is the N-year anniversary (same month+date) of the first trip, return N (≥1),
 * else 0.
 */
export function membershipAnniversary(trips: TripSummary[], now = Date.now()): number {
  const first = firstTripDate(trips);
  if (first == null) return 0;
  const f = new Date(first);
  const ref = new Date(now);
  if (f.getMonth() === ref.getMonth() && f.getDate() === ref.getDate()) {
    const years = ref.getFullYear() - f.getFullYear();
    return years >= 1 ? years : 0;
  }
  return 0;
}

/** Distance (m) for a calendar year, only counting up to the same month/day as `now`. */
export function yearToDateDistanceM(trips: TripSummary[], year: number, now = Date.now()): number {
  const ref = new Date(now);
  const cutoffMonth = ref.getMonth();
  const cutoffDate = ref.getDate();
  let m = 0;
  for (const t of trips) {
    const d = new Date(t.startedUtc);
    if (isNaN(d.getTime()) || d.getFullYear() !== year) continue;
    const before = d.getMonth() < cutoffMonth || (d.getMonth() === cutoffMonth && d.getDate() <= cutoffDate);
    if (before) m += t.distanceM;
  }
  return Math.round(m);
}

export interface YearOverYear {
  thisYearM: number;
  lastYearM: number;
  deltaPct: number;
}

/** Year-to-date distance this year vs last year at the same point in the calendar. */
export function yearOverYear(trips: TripSummary[], now = Date.now()): YearOverYear {
  const y = new Date(now).getFullYear();
  const thisYearM = yearToDateDistanceM(trips, y, now);
  const lastYearM = yearToDateDistanceM(trips, y - 1, now);
  const deltaPct = lastYearM > 0 ? Math.round(((thisYearM - lastYearM) / lastYearM) * 100) : 0;
  return { thisYearM, lastYearM, deltaPct };
}
