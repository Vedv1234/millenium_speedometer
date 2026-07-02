import type { TripSummary } from '../storage/trips';

/**
 * Time-of-day and calendar-streak aggregates over trip summaries (features 10–12).
 * All pure + testable over TripSummary[].
 */

export type PartOfDay = 'morning' | 'afternoon' | 'evening' | 'night';
export interface PartOfDayBucket {
  part: PartOfDay;
  count: number;
  distanceM: number;
}

/** Local hour → part-of-day bucket. */
function partForHour(h: number): PartOfDay {
  if (h >= 5 && h < 12) return 'morning';
  if (h >= 12 && h < 17) return 'afternoon';
  if (h >= 17 && h < 21) return 'evening';
  return 'night';
}

/** Counts + distance grouped into morning/afternoon/evening/night by trip start time. */
export function partOfDayStats(trips: TripSummary[]): PartOfDayBucket[] {
  const parts: PartOfDay[] = ['morning', 'afternoon', 'evening', 'night'];
  const out: Record<PartOfDay, PartOfDayBucket> = {
    morning: { part: 'morning', count: 0, distanceM: 0 },
    afternoon: { part: 'afternoon', count: 0, distanceM: 0 },
    evening: { part: 'evening', count: 0, distanceM: 0 },
    night: { part: 'night', count: 0, distanceM: 0 },
  };
  for (const t of trips) {
    const d = new Date(t.startedUtc);
    if (isNaN(d.getTime())) continue;
    const b = out[partForHour(d.getHours())];
    b.count += 1;
    b.distanceM += t.distanceM;
  }
  return parts.map((p) => out[p]);
}

/** Local YYYY-MM-DD key for a trip's start. */
function dayKey(startedUtc: string): string | null {
  const d = new Date(startedUtc);
  if (isNaN(d.getTime())) return null;
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function dayNumber(key: string): number {
  // days since epoch for a YYYY-MM-DD key, comparing calendar days
  const [y, m, d] = key.split('-').map(Number);
  return Math.floor(Date.UTC(y, m - 1, d) / 86400000);
}

export interface StreakResult {
  current: number;
  longest: number;
}

/**
 * Current (counting back from today) and longest run of consecutive active days.
 * "Active" = at least one trip that day.
 */
export function currentAndLongestActiveStreak(trips: TripSummary[], now = Date.now()): StreakResult {
  const days = new Set<number>();
  for (const t of trips) {
    const k = dayKey(t.startedUtc);
    if (k) days.add(dayNumber(k));
  }
  if (days.size === 0) return { current: 0, longest: 0 };
  const sorted = [...days].sort((a, b) => a - b);

  // longest consecutive run
  let longest = 1;
  let run = 1;
  for (let i = 1; i < sorted.length; i++) {
    if (sorted[i] === sorted[i - 1] + 1) run += 1;
    else run = 1;
    if (run > longest) longest = run;
  }

  // current run counting back from today (or yesterday if not active today)
  const todayKey = dayKey(new Date(now).toISOString().slice(0, 10) + 'T00:00:00');
  const today = todayKey ? dayNumber(todayKey) : Math.floor(now / 86400000);
  let current = 0;
  let cursor = days.has(today) ? today : days.has(today - 1) ? today - 1 : null;
  while (cursor != null && days.has(cursor)) {
    current += 1;
    cursor -= 1;
  }
  return { current, longest };
}

/** Average trips per active day (>= 1; 0 if no trips). */
export function tripDensity(trips: TripSummary[]): number {
  const days = new Set<string>();
  for (const t of trips) {
    const k = dayKey(t.startedUtc);
    if (k) days.add(k);
  }
  return days.size ? +(trips.length / days.size).toFixed(2) : 0;
}
