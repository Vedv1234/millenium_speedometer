import { Trip } from '../types';
import { haversineM } from '../trip/geo';

/**
 * Classify the shape of a route (feature 8): a loop/out-and-back returns near its start,
 * while point-to-point ends far away. Out-and-back is distinguished from a loop by its
 * path length being close to twice the maximum displacement (it retraces). Pure + testable.
 */
export type RouteShape = 'loop' | 'out-and-back' | 'point-to-point';

export function classifyRouteShape(trip: Trip): RouteShape {
  const r = trip.route;
  if (r.length < 3) return 'point-to-point';
  const start = r[0];
  const end = r[r.length - 1];
  const dStartEnd = haversineM(start.lat, start.lon, end.lat, end.lon);
  let maxDisp = 0;
  for (const p of r) maxDisp = Math.max(maxDisp, haversineM(start.lat, start.lon, p.lat, p.lon));

  // Ends far from start relative to how far it ventured -> point-to-point.
  if (dStartEnd > 500 && dStartEnd > maxDisp * 0.5) return 'point-to-point';
  // Returns near start: out-and-back if total length ≈ 2× max displacement, else a loop.
  return trip.distanceM < maxDisp * 2.6 ? 'out-and-back' : 'loop';
}
