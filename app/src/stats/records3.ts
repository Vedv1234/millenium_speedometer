import type { TripSummary } from '../storage/trips';

/**
 * Best single-day and single-week distance records (features 10, 11). Pure + testable.
 */
export interface BestPeriod {
  key: string; // day (YYYY-MM-DD) or ISO week start (YYYY-MM-DD)
  distanceM: number;
  trips: number;
}

function localDayKey(startedUtc: string): string | null {
  const d = new Date(startedUtc);
  if (isNaN(d.getTime())) return null;
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** Monday-anchored week key for a date. */
function weekKey(startedUtc: string): string | null {
  const d = new Date(startedUtc);
  if (isNaN(d.getTime())) return null;
  const day = (d.getDay() + 6) % 7; // 0 = Monday
  const monday = new Date(d.getFullYear(), d.getMonth(), d.getDate() - day);
  return `${monday.getFullYear()}-${String(monday.getMonth() + 1).padStart(2, '0')}-${String(monday.getDate()).padStart(2, '0')}`;
}

function bestBy(trips: TripSummary[], keyFn: (s: string) => string | null): BestPeriod | null {
  const by = new Map<string, { distanceM: number; trips: number }>();
  for (const t of trips) {
    const k = keyFn(t.startedUtc);
    if (!k) continue;
    const e = by.get(k) ?? { distanceM: 0, trips: 0 };
    e.distanceM += t.distanceM;
    e.trips += 1;
    by.set(k, e);
  }
  let best: BestPeriod | null = null;
  for (const [key, e] of by) {
    if (!best || e.distanceM > best.distanceM) best = { key, distanceM: Math.round(e.distanceM), trips: e.trips };
  }
  return best;
}

/** Highest-distance single calendar day (feature 10). */
export function bestDistanceDay(trips: TripSummary[]): BestPeriod | null {
  return bestBy(trips, localDayKey);
}

/** Highest-distance single (Mon–Sun) week (feature 11). */
export function bestDistanceWeek(trips: TripSummary[]): BestPeriod | null {
  return bestBy(trips, weekKey);
}
