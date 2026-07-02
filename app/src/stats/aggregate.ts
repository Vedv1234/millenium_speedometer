import type { TripSummary } from '../storage/trips';
import { TransportMode } from '../types';

/**
 * Cross-trip aggregates over trip summaries (features 1–4, 15). All pure + testable.
 */

export interface ModeAverage {
  mode: TransportMode;
  count: number;
  distanceM: number;
  avgSpeedMps: number;
}

export function averagesByMode(trips: TripSummary[]): ModeAverage[] {
  const map = new Map<TransportMode, { count: number; distanceM: number; speedSum: number }>();
  for (const t of trips) {
    const m = map.get(t.mode) ?? { count: 0, distanceM: 0, speedSum: 0 };
    m.count++;
    m.distanceM += t.distanceM;
    m.speedSum += t.avgSpeedMps;
    map.set(t.mode, m);
  }
  return [...map.entries()].map(([mode, v]) => ({
    mode,
    count: v.count,
    distanceM: v.distanceM,
    avgSpeedMps: v.count ? v.speedSum / v.count : 0,
  }));
}

function dayKey(d: Date): string {
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
}

export function activeDayCount(trips: TripSummary[]): number {
  return new Set(trips.map((t) => dayKey(new Date(t.startedUtc)))).size;
}

/** 0..100: share of the last 28 days that had at least one trip. */
export function consistencyScore(trips: TripSummary[], now = Date.now()): number {
  const days = new Set<string>();
  for (const t of trips) {
    const ts = new Date(t.startedUtc).getTime();
    if (ts >= now - 28 * 86400000) days.add(dayKey(new Date(ts)));
  }
  return Math.round((days.size / 28) * 100);
}

export type TripMetric = 'distanceM' | 'maxSpeedMps' | 'durationMs';

export function topTrips(trips: TripSummary[], metric: TripMetric, n = 5): TripSummary[] {
  return [...trips].sort((a, b) => b[metric] - a[metric]).slice(0, n);
}

/** Average trips per week across the span covered by the data. */
export function tripsPerWeek(trips: TripSummary[]): number {
  if (trips.length < 2) return trips.length;
  const times = trips.map((t) => new Date(t.startedUtc).getTime());
  const spanWeeks = Math.max(1, (Math.max(...times) - Math.min(...times)) / (7 * 86400000));
  return +(trips.length / spanWeeks).toFixed(1);
}
