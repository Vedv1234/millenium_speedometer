import { RoutePoint } from '../types';

/**
 * Resample a route onto a fixed time interval (feature 7) via linear interpolation of
 * lat/lon/speed/alt. Useful for normalizing tracks before comparison/export. Pure + testable.
 */
export function resampleByTime(route: RoutePoint[], intervalMs: number): RoutePoint[] {
  if (route.length < 2 || intervalMs <= 0) return route;
  const start = route[0].t;
  const end = route[route.length - 1].t;
  const out: RoutePoint[] = [];
  let lo = 0;
  for (let t = start; t <= end; t += intervalMs) {
    while (lo < route.length - 2 && route[lo + 1].t < t) lo++;
    const a = route[lo];
    const b = route[Math.min(lo + 1, route.length - 1)];
    const span = b.t - a.t;
    const f = span > 0 ? Math.min(1, Math.max(0, (t - a.t) / span)) : 0;
    out.push({
      t,
      lat: a.lat + (b.lat - a.lat) * f,
      lon: a.lon + (b.lon - a.lon) * f,
      speedMps: a.speedMps + (b.speedMps - a.speedMps) * f,
      alt: a.alt != null && b.alt != null ? a.alt + (b.alt - a.alt) * f : a.alt ?? b.alt ?? null,
    });
  }
  return out;
}
