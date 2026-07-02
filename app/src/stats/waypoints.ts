import { RoutePoint, Waypoint, WaypointKind } from '../types';
import { haversineM } from '../trip/geo';

/**
 * Waypoint analysis (features 2–6). Pure + testable.
 */

/** Index of the route point closest in time to a timestamp. */
export function nearestRouteIndexByTime(route: RoutePoint[], t: number): number {
  if (route.length === 0) return -1;
  let best = 0;
  let bestDt = Infinity;
  for (let i = 0; i < route.length; i++) {
    const dt = Math.abs(route[i].t - t);
    if (dt < bestDt) { bestDt = dt; best = i; }
  }
  return best;
}

/** Cumulative distance (m) from the start to the route point nearest the waypoint. */
export function waypointDistanceAlongM(route: RoutePoint[], wp: Waypoint): number {
  const idx = nearestRouteIndexByTime(route, wp.t);
  if (idx <= 0) return 0;
  let d = 0;
  for (let i = 1; i <= idx; i++) d += haversineM(route[i - 1].lat, route[i - 1].lon, route[i].lat, route[i].lon);
  return Math.round(d);
}

/** Counts of waypoints per kind. */
export function waypointsByKind(wps: Waypoint[]): { kind: WaypointKind; count: number }[] {
  const map = new Map<WaypointKind, number>();
  for (const w of wps) map.set(w.kind, (map.get(w.kind) ?? 0) + 1);
  return [...map.entries()].map(([kind, count]) => ({ kind, count })).sort((a, b) => b.count - a.count);
}

const ICONS: Record<WaypointKind, string> = {
  photo: '📷', water: '💧', view: '🌄', hazard: '⚠️', rest: '☕', note: '📝',
};

export function waypointIcon(kind: WaypointKind): string {
  return ICONS[kind] ?? '📍';
}
