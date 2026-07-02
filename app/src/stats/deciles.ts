import { Trip } from '../types';

/**
 * Speed deciles (feature 6): the 10th, 20th … 100th percentile of moving speed.
 * Pure + testable.
 */
export function speedDeciles(trip: Trip): number[] {
  const speeds = trip.route.map((p) => p.speedMps).filter((s) => s >= 0).sort((a, b) => a - b);
  if (speeds.length === 0) return new Array(10).fill(0);
  const out: number[] = [];
  for (let d = 1; d <= 10; d++) {
    const idx = Math.min(speeds.length - 1, Math.ceil((d / 10) * speeds.length) - 1);
    out.push(+speeds[Math.max(0, idx)].toFixed(2));
  }
  return out;
}
