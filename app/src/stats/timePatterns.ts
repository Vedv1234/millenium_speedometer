import type { TripSummary } from '../storage/trips';

/**
 * When-you-travel patterns (features 4, 5, 6). Pure + testable aggregations over trip
 * summaries: counts by hour-of-day, by weekday, and rolling distance over the last N days.
 */
export function tripsByHour(trips: TripSummary[]): number[] {
  const bins = new Array(24).fill(0);
  for (const t of trips) bins[new Date(t.startedUtc).getHours()]++;
  return bins;
}

export function tripsByWeekday(trips: TripSummary[]): number[] {
  const bins = new Array(7).fill(0); // 0 = Sunday
  for (const t of trips) bins[new Date(t.startedUtc).getDay()]++;
  return bins;
}

export function rollingDistanceM(trips: TripSummary[], days: number, now = Date.now()): number {
  const cutoff = now - days * 86400000;
  return trips
    .filter((t) => new Date(t.startedUtc).getTime() >= cutoff)
    .reduce((s, t) => s + t.distanceM, 0);
}
