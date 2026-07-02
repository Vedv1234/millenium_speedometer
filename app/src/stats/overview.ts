import type { TripSummary } from '../storage/trips';

/**
 * Small overview aggregates for the Stats header cards (features 7, 9, 11, 13, 15).
 * All pure + testable.
 */
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export interface BestMonth {
  key: string; // YYYY-MM
  label: string; // "Jun 2026"
  distanceM: number;
}

/** Highest-distance calendar month (feature 7). */
export function bestMonth(trips: TripSummary[]): BestMonth | null {
  const by = new Map<string, number>();
  for (const t of trips) {
    const d = new Date(t.startedUtc);
    if (isNaN(d.getTime())) continue;
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
    by.set(key, (by.get(key) ?? 0) + t.distanceM);
  }
  let best: BestMonth | null = null;
  for (const [key, m] of by) {
    if (!best || m > best.distanceM) {
      const [y, mo] = key.split('-').map(Number);
      best = { key, label: `${MONTHS[mo - 1]} ${y}`, distanceM: Math.round(m) };
    }
  }
  return best;
}

export interface TripAverages {
  distanceM: number;
  durationMs: number;
  avgSpeedMps: number;
  medianDistanceM: number;
}

/** Per-trip averages + median distance (features 9, 15). */
export function averageTripStats(trips: TripSummary[]): TripAverages {
  if (trips.length === 0) return { distanceM: 0, durationMs: 0, avgSpeedMps: 0, medianDistanceM: 0 };
  const n = trips.length;
  const dist = trips.reduce((s, t) => s + t.distanceM, 0) / n;
  const dur = trips.reduce((s, t) => s + t.durationMs, 0) / n;
  const spd = trips.reduce((s, t) => s + t.avgSpeedMps, 0) / n;
  const sorted = trips.map((t) => t.distanceM).sort((a, b) => a - b);
  const median = sorted[Math.floor(n / 2)];
  return { distanceM: Math.round(dist), durationMs: Math.round(dur), avgSpeedMps: +spd.toFixed(2), medianDistanceM: Math.round(median) };
}

/** Last-7-days distance mapped to 0–4 intensity levels for a sparkbar (feature 11). */
export function weekIntensityLevels(trips: TripSummary[], now = Date.now()): number[] {
  const days = new Array(7).fill(0);
  for (const t of trips) {
    const ts = new Date(t.startedUtc).getTime();
    if (isNaN(ts)) continue;
    const idx = 6 - Math.floor((now - ts) / 86400000);
    if (idx >= 0 && idx < 7) days[idx] += t.distanceM / 1000;
  }
  const max = Math.max(...days, 0.001);
  return days.map((km) => (km <= 0 ? 0 : Math.max(1, Math.ceil((km / max) * 4))));
}

/** Most common trip start hour (0–23), or null (feature 13). */
export function busiestStartHour(trips: TripSummary[]): number | null {
  const hours = new Array(24).fill(0);
  let any = false;
  for (const t of trips) {
    const d = new Date(t.startedUtc);
    if (isNaN(d.getTime())) continue;
    hours[d.getHours()] += 1;
    any = true;
  }
  if (!any) return null;
  let best = 0;
  for (let h = 1; h < 24; h++) if (hours[h] > hours[best]) best = h;
  return best;
}
