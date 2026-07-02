import { Trip } from '../types';
import { haversineM } from '../trip/geo';

/**
 * Auto-detect laps by proximity to the start point (feature 6). Pure + testable.
 * A lap completes when the route re-enters `radiusM` of the start after having left it.
 */
export interface Lap {
  lap: number;
  elapsedSec: number; // time at lap completion (from trip start)
  splitSec: number; // time since previous lap
}

export function detectLapsByStart(trip: Trip, radiusM = 30): Lap[] {
  const r = trip.route;
  if (r.length < 3) return [];
  const start = r[0];
  const laps: Lap[] = [];
  let left = false;
  let lastLapT = r[0].t;
  for (let i = 1; i < r.length; i++) {
    const d = haversineM(start.lat, start.lon, r[i].lat, r[i].lon);
    if (d > radiusM * 2) left = true;
    else if (left && d <= radiusM) {
      const elapsedSec = Math.round((r[i].t - r[0].t) / 1000);
      laps.push({ lap: laps.length + 1, elapsedSec, splitSec: Math.round((r[i].t - lastLapT) / 1000) });
      lastLapT = r[i].t;
      left = false;
    }
  }
  return laps;
}
