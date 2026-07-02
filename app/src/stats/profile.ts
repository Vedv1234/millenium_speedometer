import { Trip } from '../types';

/**
 * Downsampled sparkline series for compact charts (features 4, 5). Pure + testable.
 */
function downsample(values: number[], n: number): number[] {
  if (values.length === 0) return [];
  if (values.length <= n) return values.map((v) => +v.toFixed(1));
  const out: number[] = [];
  const bucket = values.length / n;
  for (let i = 0; i < n; i++) {
    const start = Math.floor(i * bucket);
    const end = Math.max(start + 1, Math.floor((i + 1) * bucket));
    let sum = 0, count = 0;
    for (let j = start; j < end && j < values.length; j++) { sum += values[j]; count++; }
    out.push(+(sum / count).toFixed(1));
  }
  return out;
}

/** Altitude (m) downsampled to ~n points for a sparkline. */
export function elevationSparkline(trip: Trip, n = 24): number[] {
  const alts = trip.route.filter((p) => p.alt != null).map((p) => p.alt as number);
  return downsample(alts, n);
}

/** Speed (m/s) downsampled to ~n points for a sparkline. */
export function speedSparkline(trip: Trip, n = 24): number[] {
  return downsample(trip.route.map((p) => p.speedMps), n);
}
