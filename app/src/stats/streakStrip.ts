import type { TripSummary } from '../storage/trips';

/**
 * Recent-activity strip + regularity grade (features 6, 7). Pure + testable.
 */

/** Boolean per day (oldest→newest) for the last `days` days: was there a trip? */
export function recentActivityStrip(trips: TripSummary[], days = 14, now = Date.now()): boolean[] {
  const active = new Set<string>();
  for (const t of trips) {
    const d = new Date(t.startedUtc);
    if (!isNaN(d.getTime())) active.add(d.toDateString());
  }
  const out: boolean[] = [];
  for (let i = days - 1; i >= 0; i--) {
    const day = new Date(now - i * 86400000).toDateString();
    out.push(active.has(day));
  }
  return out;
}

export interface RegularityGrade {
  activeWeeks: number; // of the last 4
  grade: string;
}

/** Letter grade from how many of the last 4 weeks had at least one trip. */
export function regularityGrade(trips: TripSummary[], now = Date.now()): RegularityGrade {
  const weekActive = [false, false, false, false];
  for (const t of trips) {
    const ts = new Date(t.startedUtc).getTime();
    if (isNaN(ts)) continue;
    const weeksAgo = Math.floor((now - ts) / (7 * 86400000));
    if (weeksAgo >= 0 && weeksAgo < 4) weekActive[weeksAgo] = true;
  }
  const activeWeeks = weekActive.filter(Boolean).length;
  const grade = ['F', 'D', 'C', 'B', 'A'][activeWeeks];
  return { activeWeeks, grade };
}
