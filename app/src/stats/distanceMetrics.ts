import { Trip } from '../types';
import { haversineM } from '../trip/geo';
import { gradeFactor } from './gap';
import { movingStoppedSplit } from './tripAnalytics';

/**
 * Distance-derived metrics (features 4, 5, 9, 10). Pure + testable.
 */

/** True 3D distance accounting for elevation change between fixes. */
export function elevationAdjustedDistanceM(trip: Trip): number {
  let d = 0;
  for (let i = 1; i < trip.route.length; i++) {
    const a = trip.route[i - 1];
    const b = trip.route[i];
    const horiz = haversineM(a.lat, a.lon, b.lat, b.lon);
    const dAlt = a.alt != null && b.alt != null ? b.alt - a.alt : 0;
    d += Math.sqrt(horiz * horiz + dAlt * dAlt);
  }
  return d;
}

/** Flat-equivalent distance: horizontal distance weighted by terrain difficulty. */
export function gradeAdjustedDistanceM(trip: Trip): number {
  let d = 0;
  for (let i = 1; i < trip.route.length; i++) {
    const a = trip.route[i - 1];
    const b = trip.route[i];
    const horiz = haversineM(a.lat, a.lon, b.lat, b.lon);
    const grade = a.alt != null && b.alt != null && horiz > 1 ? ((b.alt - a.alt) / horiz) * 100 : 0;
    d += horiz * gradeFactor(grade);
  }
  return d;
}

/** Area of the route's bounding box in km². */
export function boundingBoxAreaKm2(trip: Trip): number {
  if (trip.route.length < 2) return 0;
  const lats = trip.route.map((p) => p.lat);
  const lons = trip.route.map((p) => p.lon);
  const midLat = ((Math.min(...lats) + Math.max(...lats)) / 2) * (Math.PI / 180);
  const hM = (Math.max(...lats) - Math.min(...lats)) * 111320;
  const wM = (Math.max(...lons) - Math.min(...lons)) * 111320 * Math.cos(midLat);
  return +((hM * wM) / 1e6).toFixed(3);
}

/** Percentage of trip time spent moving. */
export function movingTimePct(trip: Trip): number {
  const { movingMs, stoppedMs } = movingStoppedSplit(trip);
  const total = movingMs + stoppedMs;
  return total > 0 ? Math.round((movingMs / total) * 100) : 0;
}
