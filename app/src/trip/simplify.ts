import { RoutePoint } from '../types';
import { haversineM } from './geo';

/**
 * Douglas–Peucker route simplification (feature 10). Reduces the number of points in a
 * track while preserving its shape within `toleranceM`, shrinking GPX/CSV exports. Pure
 * and testable. Perpendicular distance is approximated in a local planar projection.
 */
export function simplifyRoute(route: RoutePoint[], toleranceM = 5): RoutePoint[] {
  if (route.length <= 2) return route;
  const keep = new Array(route.length).fill(false);
  keep[0] = true;
  keep[route.length - 1] = true;
  dp(route, 0, route.length - 1, toleranceM, keep);
  return route.filter((_, i) => keep[i]);
}

function dp(pts: RoutePoint[], lo: number, hi: number, tol: number, keep: boolean[]): void {
  if (hi <= lo + 1) return;
  let maxDist = 0;
  let idx = -1;
  for (let i = lo + 1; i < hi; i++) {
    const d = perpDistanceM(pts[i], pts[lo], pts[hi]);
    if (d > maxDist) {
      maxDist = d;
      idx = i;
    }
  }
  if (maxDist > tol && idx !== -1) {
    keep[idx] = true;
    dp(pts, lo, idx, tol, keep);
    dp(pts, idx, hi, tol, keep);
  }
}

/** Perpendicular distance (m) from point p to the segment a→b, via local equirectangular. */
function perpDistanceM(p: RoutePoint, a: RoutePoint, b: RoutePoint): number {
  const mLat = 111320; // metres per degree latitude
  const mLon = 111320 * Math.cos((a.lat * Math.PI) / 180);
  const ax = a.lon * mLon, ay = a.lat * mLat;
  const bx = b.lon * mLon, by = b.lat * mLat;
  const px = p.lon * mLon, py = p.lat * mLat;
  const dx = bx - ax, dy = by - ay;
  const len2 = dx * dx + dy * dy;
  if (len2 === 0) return haversineM(p.lat, p.lon, a.lat, a.lon);
  const t = Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len2));
  const cx = ax + t * dx, cy = ay + t * dy;
  return Math.hypot(px - cx, py - cy);
}
