import type { TripSummary } from '../storage/trips';

/**
 * Per-mode activity rollup + best time-of-day (features 7, 8). Pure + testable.
 */
export interface ModeActivity {
  mode: string;
  trips: number;
  distanceM: number;
  lastUsedMs: number | null;
}

export function modeActivity(trips: TripSummary[]): ModeActivity[] {
  const map = new Map<string, ModeActivity>();
  for (const t of trips) {
    const e = map.get(t.mode) ?? { mode: t.mode, trips: 0, distanceM: 0, lastUsedMs: null };
    e.trips += 1;
    e.distanceM += t.distanceM;
    const ts = new Date(t.startedUtc).getTime();
    if (!isNaN(ts) && (e.lastUsedMs == null || ts > e.lastUsedMs)) e.lastUsedMs = ts;
    map.set(t.mode, e);
  }
  return [...map.values()]
    .map((e) => ({ ...e, distanceM: Math.round(e.distanceM) }))
    .sort((a, b) => b.distanceM - a.distanceM);
}

export type PartOfDay = 'morning' | 'afternoon' | 'evening' | 'night';

/** The part of day with the highest average speed (feature 8), or null. */
export function bestTimeOfDay(trips: TripSummary[]): { part: PartOfDay; avgMps: number } | null {
  const buckets: Record<PartOfDay, { sum: number; n: number }> = {
    morning: { sum: 0, n: 0 }, afternoon: { sum: 0, n: 0 }, evening: { sum: 0, n: 0 }, night: { sum: 0, n: 0 },
  };
  for (const t of trips) {
    const d = new Date(t.startedUtc);
    if (isNaN(d.getTime()) || t.avgSpeedMps <= 0) continue;
    const h = d.getHours();
    const part: PartOfDay = h >= 5 && h < 12 ? 'morning' : h >= 12 && h < 17 ? 'afternoon' : h >= 17 && h < 21 ? 'evening' : 'night';
    buckets[part].sum += t.avgSpeedMps;
    buckets[part].n += 1;
  }
  let best: { part: PartOfDay; avgMps: number } | null = null;
  (Object.keys(buckets) as PartOfDay[]).forEach((part) => {
    const b = buckets[part];
    if (b.n > 0) {
      const avg = b.sum / b.n;
      if (!best || avg > best.avgMps) best = { part, avgMps: +avg.toFixed(2) };
    }
  });
  return best;
}
