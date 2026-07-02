import type { TripSummary } from '../storage/trips';

/**
 * Compare a trip to your personal averages, and split weekday vs weekend (features 1, 2).
 * Pure + testable.
 */
export interface AverageComparison {
  distancePct: number; // % vs your average (e.g. +25 = 25% longer than usual)
  speedPct: number;
  climbPct: number;
  durationPct: number;
}

function pct(value: number, avg: number): number {
  if (avg <= 0) return 0;
  return Math.round(((value - avg) / avg) * 100);
}

export function compareToAverage(trip: TripSummary, others: TripSummary[]): AverageComparison {
  const pool = others.filter((t) => t.id !== trip.id);
  if (pool.length === 0) return { distancePct: 0, speedPct: 0, climbPct: 0, durationPct: 0 };
  const mean = (sel: (t: TripSummary) => number) => pool.reduce((s, t) => s + sel(t), 0) / pool.length;
  return {
    distancePct: pct(trip.distanceM, mean((t) => t.distanceM)),
    speedPct: pct(trip.avgSpeedMps, mean((t) => t.avgSpeedMps)),
    climbPct: pct(trip.elevationGainM, mean((t) => t.elevationGainM)),
    durationPct: pct(trip.durationMs, mean((t) => t.durationMs)),
  };
}

export interface SplitBucket {
  distanceM: number;
  trips: number;
}
export interface WeekdayWeekend {
  weekday: SplitBucket;
  weekend: SplitBucket;
}

export function weekdayVsWeekend(trips: TripSummary[]): WeekdayWeekend {
  const out: WeekdayWeekend = { weekday: { distanceM: 0, trips: 0 }, weekend: { distanceM: 0, trips: 0 } };
  for (const t of trips) {
    const d = new Date(t.startedUtc);
    if (isNaN(d.getTime())) continue;
    const isWeekend = d.getDay() === 0 || d.getDay() === 6;
    const b = isWeekend ? out.weekend : out.weekday;
    b.distanceM += t.distanceM;
    b.trips += 1;
  }
  out.weekday.distanceM = Math.round(out.weekday.distanceM);
  out.weekend.distanceM = Math.round(out.weekend.distanceM);
  return out;
}
