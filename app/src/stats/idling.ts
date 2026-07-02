import { Trip } from '../types';

/**
 * Idle-time analysis (feature 8). Pure + testable.
 * Idle = segments with near-zero speed (< 0.8 m/s).
 */
const IDLE_MPS = 0.8;

/** Total idle time (ms) across the trip. */
export function idleTimeMs(trip: Trip): number {
  const r = trip.route;
  let ms = 0;
  for (let i = 1; i < r.length; i++) {
    const dt = r[i].t - r[i - 1].t;
    if (dt <= 0) continue;
    const v = (r[i].speedMps + r[i - 1].speedMps) / 2;
    if (v < IDLE_MPS) ms += dt;
  }
  return ms;
}

/** True if total idle time exceeds the threshold (default 5 min) — wasteful for vehicles. */
export function excessiveIdle(trip: Trip, thresholdSec = 300): boolean {
  return idleTimeMs(trip) / 1000 >= thresholdSec;
}
