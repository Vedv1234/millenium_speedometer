import { RoutePoint } from '../types';

/**
 * Point-to-path distance via a local equirectangular projection (features 1–3).
 * Pure + testable; accurate to a few metres over the short spans relevant here.
 */
function toXY(lat: number, lon: number, lat0: number): { x: number; y: number } {
  const R = 6371000;
  const rad = Math.PI / 180;
  return { x: R * (lon * rad) * Math.cos(lat0 * rad), y: R * (lat * rad) };
}

/** Distance (m) from point P to the segment A–B. */
export function distancePointToSegmentM(plat: number, plon: number, alat: number, alon: number, blat: number, blon: number): number {
  const lat0 = (plat + alat + blat) / 3;
  const p = toXY(plat, plon, lat0);
  const a = toXY(alat, alon, lat0);
  const b = toXY(blat, blon, lat0);
  const abx = b.x - a.x, aby = b.y - a.y;
  const apx = p.x - a.x, apy = p.y - a.y;
  const len2 = abx * abx + aby * aby;
  const t = len2 > 0 ? Math.max(0, Math.min(1, (apx * abx + apy * aby) / len2)) : 0;
  const cx = a.x + t * abx, cy = a.y + t * aby;
  return Math.hypot(p.x - cx, p.y - cy);
}

/** Minimum distance (m) from a point to any segment of the route. */
export function distanceToPath(lat: number, lon: number, route: RoutePoint[]): number {
  if (route.length === 0) return Infinity;
  if (route.length === 1) return distancePointToSegmentM(lat, lon, route[0].lat, route[0].lon, route[0].lat, route[0].lon);
  let min = Infinity;
  for (let i = 1; i < route.length; i++) {
    const d = distancePointToSegmentM(lat, lon, route[i - 1].lat, route[i - 1].lon, route[i].lat, route[i].lon);
    if (d < min) min = d;
  }
  return min;
}

/** Index of the route vertex nearest the point. */
export function nearestVertexIndex(lat: number, lon: number, route: RoutePoint[]): number {
  let best = 0, bestD = Infinity;
  for (let i = 0; i < route.length; i++) {
    const d = distancePointToSegmentM(lat, lon, route[i].lat, route[i].lon, route[i].lat, route[i].lon);
    if (d < bestD) { bestD = d; best = i; }
  }
  return best;
}
