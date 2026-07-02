import type { TripSummary } from '../storage/trips';

/**
 * Glanceable digests: today's totals and month-over-month (features 4, 5). Pure + testable.
 */
export interface DayBreakdown {
  trips: number;
  distanceM: number;
  durationMs: number;
  elevationGainM: number;
}

export function dayBreakdown(trips: TripSummary[], now = Date.now()): DayBreakdown {
  const today = new Date(now).toDateString();
  const out: DayBreakdown = { trips: 0, distanceM: 0, durationMs: 0, elevationGainM: 0 };
  for (const t of trips) {
    const d = new Date(t.startedUtc);
    if (isNaN(d.getTime()) || d.toDateString() !== today) continue;
    out.trips += 1;
    out.distanceM += t.distanceM;
    out.durationMs += t.durationMs;
    out.elevationGainM += t.elevationGainM;
  }
  out.distanceM = Math.round(out.distanceM);
  out.elevationGainM = Math.round(out.elevationGainM);
  return out;
}

export interface MonthOverMonth {
  thisMonthM: number;
  lastMonthM: number;
  deltaPct: number;
}

export function monthOverMonth(trips: TripSummary[], now = Date.now()): MonthOverMonth {
  const ref = new Date(now);
  const thisY = ref.getFullYear(), thisM = ref.getMonth();
  const lastDate = new Date(thisY, thisM - 1, 1);
  const lastY = lastDate.getFullYear(), lastM = lastDate.getMonth();
  let thisMonthM = 0, lastMonthM = 0;
  for (const t of trips) {
    const d = new Date(t.startedUtc);
    if (isNaN(d.getTime())) continue;
    if (d.getFullYear() === thisY && d.getMonth() === thisM) thisMonthM += t.distanceM;
    else if (d.getFullYear() === lastY && d.getMonth() === lastM) lastMonthM += t.distanceM;
  }
  const deltaPct = lastMonthM > 0 ? Math.round(((thisMonthM - lastMonthM) / lastMonthM) * 100) : 0;
  return { thisMonthM: Math.round(thisMonthM), lastMonthM: Math.round(lastMonthM), deltaPct };
}
