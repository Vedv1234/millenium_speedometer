import { Trip, RoutePoint } from '../types';
import { tripFromRoute } from './rebuild';
import { haversineM } from './geo';

/**
 * Trip-editing transforms (features 1, 2, 8). All pure — they return a new Trip with
 * recomputed aggregates and never mutate the input.
 */

/** Crop a trip to a time window [startMs, endMs] (absolute timestamps). */
export function trimToWindow(trip: Trip, startMs: number, endMs: number): Trip {
  const route = trip.route.filter((p) => p.t >= startMs && p.t <= endMs);
  if (route.length < 2) return trip;
  return { ...tripFromRoute(route, trip, 'trim'), name: trip.name, note: trip.note, tags: trip.tags, rating: trip.rating };
}

/** Strip leading and trailing idle (speed < 0.8 m/s) from a trip. */
export function cropToMoving(trip: Trip): Trip {
  const r = trip.route;
  let start = 0;
  while (start < r.length && r[start].speedMps < 0.8) start++;
  let end = r.length - 1;
  while (end > start && r[end].speedMps < 0.8) end--;
  if (end - start < 1) return trip;
  const route = r.slice(start, end + 1);
  return { ...tripFromRoute(route, trip, 'crop'), name: trip.name, note: trip.note, tags: trip.tags, rating: trip.rating };
}

/**
 * Remove obvious GPS spikes: points implying an impossible jump (> 60 m/s between
 * consecutive fixes) are dropped before aggregates are recomputed.
 */
export function removeGpsSpikes(trip: Trip, maxJumpMps = 60): Trip {
  const r = trip.route;
  if (r.length < 3) return trip;
  const kept: RoutePoint[] = [r[0]];
  for (let i = 1; i < r.length; i++) {
    const prev = kept[kept.length - 1];
    const dt = (r[i].t - prev.t) / 1000;
    if (dt <= 0) continue;
    const d = haversineM(prev.lat, prev.lon, r[i].lat, r[i].lon);
    if (d / dt <= maxJumpMps) kept.push(r[i]);
  }
  if (kept.length === r.length || kept.length < 2) return trip;
  return { ...tripFromRoute(kept, trip, 'clean'), name: trip.name, note: trip.note, tags: trip.tags, rating: trip.rating };
}
