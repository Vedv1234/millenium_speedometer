import type { TripSummary } from '../storage/trips';

/**
 * Performance by day of week (features 7, 8). Pure + testable.
 */
const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

/** Average speed (m/s) for each weekday (Sun..Sat); 0 where there are no trips. */
export function avgSpeedByWeekday(trips: TripSummary[]): number[] {
  const sum = new Array(7).fill(0);
  const count = new Array(7).fill(0);
  for (const t of trips) {
    const d = new Date(t.startedUtc);
    if (isNaN(d.getTime()) || t.avgSpeedMps <= 0) continue;
    const w = d.getDay();
    sum[w] += t.avgSpeedMps;
    count[w] += 1;
  }
  return sum.map((s, i) => (count[i] > 0 ? +(s / count[i]).toFixed(2) : 0));
}

export interface BestWeekday {
  index: number;
  name: string;
  avgMps: number;
}

/** The weekday with the highest average speed, or null if no data. */
export function bestWeekday(trips: TripSummary[]): BestWeekday | null {
  const avgs = avgSpeedByWeekday(trips);
  let best = -1, bestVal = 0;
  avgs.forEach((v, i) => { if (v > bestVal) { bestVal = v; best = i; } });
  return best >= 0 ? { index: best, name: DAYS[best], avgMps: avgs[best] } : null;
}
