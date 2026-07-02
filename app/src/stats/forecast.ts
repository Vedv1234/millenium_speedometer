import type { TripSummary } from '../storage/trips';

/**
 * Distance forecasting and cross-trip composition (features 10–12). Pure + testable.
 */

export interface MonthForecast {
  soFarM: number; // distance this calendar month to date
  projectedM: number; // linear projection to month end
  daysElapsed: number;
  daysInMonth: number;
}

/** Project end-of-month distance from the current month's pace. */
export function monthDistanceForecast(trips: TripSummary[], now = Date.now()): MonthForecast {
  const ref = new Date(now);
  const y = ref.getFullYear(), m = ref.getMonth();
  const daysInMonth = new Date(y, m + 1, 0).getDate();
  const daysElapsed = ref.getDate();
  let soFarM = 0;
  for (const t of trips) {
    const d = new Date(t.startedUtc);
    if (isNaN(d.getTime())) continue;
    if (d.getFullYear() === y && d.getMonth() === m) soFarM += t.distanceM;
  }
  const projectedM = daysElapsed > 0 ? Math.round((soFarM / daysElapsed) * daysInMonth) : 0;
  return { soFarM, projectedM, daysElapsed, daysInMonth };
}

export interface ModeShareEntry {
  mode: string;
  distanceM: number;
  fraction: number; // 0..1 of total distance
  count: number;
}

/** Distance share by transport mode (feature 11). */
export function modeShare(trips: TripSummary[]): ModeShareEntry[] {
  const by = new Map<string, { distanceM: number; count: number }>();
  let total = 0;
  for (const t of trips) {
    const e = by.get(t.mode) ?? { distanceM: 0, count: 0 };
    e.distanceM += t.distanceM;
    e.count += 1;
    by.set(t.mode, e);
    total += t.distanceM;
  }
  return [...by.entries()]
    .map(([mode, e]) => ({ mode, distanceM: e.distanceM, count: e.count, fraction: total > 0 ? +(e.distanceM / total).toFixed(3) : 0 }))
    .sort((a, b) => b.distanceM - a.distanceM);
}

export interface MonthTotal {
  key: string; // YYYY-MM
  label: string; // e.g. "Jun"
  distanceM: number;
  count: number;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** Distance per calendar month, oldest→newest, limited to the last `maxMonths`. */
export function monthlyTotals(trips: TripSummary[], maxMonths = 12): MonthTotal[] {
  const by = new Map<string, MonthTotal>();
  for (const t of trips) {
    const d = new Date(t.startedUtc);
    if (isNaN(d.getTime())) continue;
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    const e = by.get(key) ?? { key, label: MONTHS[d.getMonth()], distanceM: 0, count: 0 };
    e.distanceM += t.distanceM;
    e.count += 1;
    by.set(key, e);
  }
  return [...by.values()].sort((a, b) => a.key.localeCompare(b.key)).slice(-maxMonths);
}
