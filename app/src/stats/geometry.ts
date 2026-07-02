import { Trip } from '../types';
import { haversineM } from '../trip/geo';

/**
 * Route-geometry metrics (features 1–3). Pure + testable.
 */

/** Straight-line distance (m) between two route points. */
function pathLength(trip: Trip): number {
  const r = trip.route;
  let len = 0;
  for (let i = 1; i < r.length; i++) len += haversineM(r[i - 1].lat, r[i - 1].lon, r[i].lat, r[i].lon);
  return len;
}

/**
 * Sinuosity / curviness: path length divided by the start→end straight-line distance.
 * 1.0 = perfectly straight; loops return a large value. A point-to-point ride is ~1.
 */
export function sinuosityIndex(trip: Trip): number {
  const r = trip.route;
  if (r.length < 2) return 1;
  const straight = haversineM(r[0].lat, r[0].lon, r[r.length - 1].lat, r[r.length - 1].lon);
  const len = pathLength(trip);
  if (straight < 1) return len > 1 ? 99 : 1; // loop back to start
  return +(len / straight).toFixed(2);
}

/** Farthest straight-line distance (m) reached from the trip's start point. */
export function maxDistanceFromStartM(trip: Trip): number {
  const r = trip.route;
  if (r.length === 0) return 0;
  let max = 0;
  for (const p of r) {
    const d = haversineM(r[0].lat, r[0].lon, p.lat, p.lon);
    if (d > max) max = d;
  }
  return Math.round(max);
}

/**
 * Net displacement (start→end) as a fraction of total path length (0..1).
 * Near 0 = a loop / out-and-back; near 1 = a straight point-to-point trip.
 */
export function displacementRatio(trip: Trip): number {
  const r = trip.route;
  if (r.length < 2) return 0;
  const len = pathLength(trip);
  if (len < 1) return 0;
  const net = haversineM(r[0].lat, r[0].lon, r[r.length - 1].lat, r[r.length - 1].lon);
  return +Math.min(1, net / len).toFixed(2);
}
