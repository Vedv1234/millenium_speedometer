import { Trip } from '../types';
import { haversineM } from '../trip/geo';

/**
 * Trip-quality metrics (features 6, 8). Pure + testable.
 *  - steadinessIndex: how constant the speed was (100 = perfectly steady).
 *  - gpsJumpCount: segments whose implied speed is physically impossible (GPS glitch).
 */
export function steadinessIndex(trip: Trip): number {
  const speeds = trip.route.map((p) => p.speedMps).filter((s) => s > 0.5);
  if (speeds.length < 3) return 100;
  const mean = speeds.reduce((a, b) => a + b, 0) / speeds.length;
  if (mean <= 0) return 100;
  const variance = speeds.reduce((a, b) => a + (b - mean) ** 2, 0) / speeds.length;
  const cov = Math.sqrt(variance) / mean;
  return Math.max(0, Math.round(100 * (1 - cov)));
}

const IMPOSSIBLE_MPS = 80; // ~288 km/h between fixes => GPS jump

export function gpsJumpCount(trip: Trip): number {
  let jumps = 0;
  for (let i = 1; i < trip.route.length; i++) {
    const a = trip.route[i - 1];
    const b = trip.route[i];
    const dt = (b.t - a.t) / 1000;
    if (dt <= 0) continue;
    const implied = haversineM(a.lat, a.lon, b.lat, b.lon) / dt;
    if (implied > IMPOSSIBLE_MPS) jumps++;
  }
  return jumps;
}
