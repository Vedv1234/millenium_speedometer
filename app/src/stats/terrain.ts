import { Trip } from '../types';
import { haversineM } from '../trip/geo';

/**
 * Terrain time breakdown and descent speed (features 5, 6). Pure + testable.
 * Segments are classed flat / climb / descent by grade (±3% threshold).
 */
export interface TerrainTime {
  flatMs: number;
  climbMs: number;
  descentMs: number;
}

function segGradePct(a: Trip['route'][0], b: Trip['route'][0]): { grade: number; horiz: number } {
  const horiz = haversineM(a.lat, a.lon, b.lat, b.lon);
  const grade = a.alt != null && b.alt != null && horiz > 1 ? ((b.alt - a.alt) / horiz) * 100 : 0;
  return { grade, horiz };
}

export function terrainTime(trip: Trip): TerrainTime {
  const out: TerrainTime = { flatMs: 0, climbMs: 0, descentMs: 0 };
  for (let i = 1; i < trip.route.length; i++) {
    const dt = trip.route[i].t - trip.route[i - 1].t;
    if (dt <= 0) continue;
    const { grade } = segGradePct(trip.route[i - 1], trip.route[i]);
    if (grade > 3) out.climbMs += dt;
    else if (grade < -3) out.descentMs += dt;
    else out.flatMs += dt;
  }
  return out;
}

/** Fastest speed (m/s) recorded on a descending segment. */
export function maxDescentSpeed(trip: Trip): number {
  let max = 0;
  for (let i = 1; i < trip.route.length; i++) {
    const { grade } = segGradePct(trip.route[i - 1], trip.route[i]);
    if (grade < -3) max = Math.max(max, trip.route[i].speedMps);
  }
  return max;
}
