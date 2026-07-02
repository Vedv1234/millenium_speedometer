import { Trip } from '../types';

/**
 * Speed distribution percentiles for a trip (feature 1). Median / p85 / p95 of the moving
 * speed give a fuller picture than just max/avg. Returns m/s; pure + testable.
 */
export interface SpeedPercentiles {
  median: number;
  p85: number;
  p95: number;
}

function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  const idx = Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length));
  return sorted[idx];
}

export function speedPercentiles(trip: Trip): SpeedPercentiles {
  const speeds = trip.route.map((r) => r.speedMps).filter((s) => s > 0.5).sort((a, b) => a - b);
  return { median: percentile(speeds, 50), p85: percentile(speeds, 85), p95: percentile(speeds, 95) };
}

/** Speed quartiles (q1/median/q3) of moving speed, m/s (feature 12). */
export function speedQuartiles(trip: Trip): { q1: number; median: number; q3: number } {
  const speeds = trip.route.map((r) => r.speedMps).filter((s) => s > 0.5).sort((a, b) => a - b);
  return { q1: percentile(speeds, 25), median: percentile(speeds, 50), q3: percentile(speeds, 75) };
}
