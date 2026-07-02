import { RoutePoint } from '../types';
import { haversineM } from './geo';

/**
 * Privacy zones (feature 4): before sharing/exporting a route, drop leading and trailing
 * points that fall within `radiusM` of a home location, so a shared track doesn't reveal
 * exactly where you live. Only trims the ends (where home typically is); interior points
 * are kept so the route stays meaningful.
 */
export function trimRoutePrivacy(
  route: RoutePoint[],
  home: { lat: number; lon: number } | null,
  radiusM: number
): RoutePoint[] {
  if (!home || radiusM <= 0 || route.length === 0) return route;
  const inside = (p: RoutePoint) => haversineM(p.lat, p.lon, home.lat, home.lon) <= radiusM;

  let start = 0;
  while (start < route.length && inside(route[start])) start++;
  let end = route.length - 1;
  while (end > start && inside(route[end])) end--;
  return route.slice(start, end + 1);
}
