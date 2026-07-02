import { RoutePoint } from '../types';

/**
 * Smooth GPS altitude noise with a centered moving average (feature 7). GPS vertical
 * accuracy is poor, so raw elevation gain is often inflated; smoothing first gives a more
 * realistic profile. Returns a new route (does not mutate). Pure + testable.
 */
export function smoothAltitudes(route: RoutePoint[], window = 5): RoutePoint[] {
  if (route.length < 3) return route;
  const half = Math.floor(window / 2);
  return route.map((p, i) => {
    if (p.alt == null) return p;
    let sum = 0;
    let n = 0;
    for (let j = Math.max(0, i - half); j <= Math.min(route.length - 1, i + half); j++) {
      const a = route[j].alt;
      if (a != null) {
        sum += a;
        n++;
      }
    }
    return n ? { ...p, alt: sum / n } : p;
  });
}
