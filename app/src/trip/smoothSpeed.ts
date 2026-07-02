import { RoutePoint } from '../types';

/**
 * Centered moving-average of the speed series (feature 10) to de-noise the speed graph.
 * Pure + testable; returns a number[] aligned with the route.
 */
export function smoothSpeedSeries(route: RoutePoint[], window = 5): number[] {
  const half = Math.floor(window / 2);
  return route.map((_, i) => {
    let sum = 0;
    let n = 0;
    for (let j = Math.max(0, i - half); j <= Math.min(route.length - 1, i + half); j++) {
      sum += route[j].speedMps;
      n++;
    }
    return n ? sum / n : 0;
  });
}
