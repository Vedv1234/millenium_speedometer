import type { TripSummary } from '../storage/trips';
import type { TransportMode } from '../types';

/**
 * Performance trends over time (features 4, 5). Pure + testable.
 */
export interface TrendResult {
  slopeMpsPerDay: number; // change in avg speed per day (least-squares)
  direction: 'improving' | 'declining' | 'flat';
  samples: number;
}

/** Least-squares trend of average speed over time for one mode. */
export function speedTrendSlope(trips: TripSummary[], mode: TransportMode): TrendResult {
  const pts = trips
    .filter((t) => t.mode === mode && t.avgSpeedMps > 0)
    .map((t) => ({ x: new Date(t.startedUtc).getTime(), y: t.avgSpeedMps }))
    .filter((p) => !isNaN(p.x))
    .sort((a, b) => a.x - b.x);
  if (pts.length < 3) return { slopeMpsPerDay: 0, direction: 'flat', samples: pts.length };
  const x0 = pts[0].x;
  const xs = pts.map((p) => (p.x - x0) / 86400000); // days
  const ys = pts.map((p) => p.y);
  const n = xs.length;
  const mx = xs.reduce((a, b) => a + b, 0) / n;
  const my = ys.reduce((a, b) => a + b, 0) / n;
  let num = 0, den = 0;
  for (let i = 0; i < n; i++) {
    num += (xs[i] - mx) * (ys[i] - my);
    den += (xs[i] - mx) ** 2;
  }
  const slope = den > 0 ? num / den : 0;
  const direction = slope > 0.002 ? 'improving' : slope < -0.002 ? 'declining' : 'flat';
  return { slopeMpsPerDay: +slope.toFixed(5), direction, samples: n };
}

/** Rolling N-day average speed (m/s) series, one entry per trip in time order. */
export function rollingAvgSpeedSeries(trips: TripSummary[], windowDays = 30): { t: number; avgMps: number }[] {
  const sorted = trips
    .filter((t) => t.avgSpeedMps > 0)
    .map((t) => ({ t: new Date(t.startedUtc).getTime(), v: t.avgSpeedMps }))
    .filter((p) => !isNaN(p.t))
    .sort((a, b) => a.t - b.t);
  const win = windowDays * 86400000;
  return sorted.map((p, i) => {
    let sum = 0, count = 0;
    for (let j = i; j >= 0 && p.t - sorted[j].t <= win; j--) { sum += sorted[j].v; count++; }
    return { t: p.t, avgMps: +(sum / count).toFixed(2) };
  });
}
