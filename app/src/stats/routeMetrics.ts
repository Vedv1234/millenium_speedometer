import { Trip } from '../types';
import { haversineM, bearingDeg } from '../trip/geo';

/**
 * Route geometry & pacing metrics (features 7, 8, 9). Pure + testable.
 */

/** Straight-line distance ÷ travelled distance: 1 = perfectly direct, lower = winding. */
export function routeEfficiency(trip: Trip): number {
  if (trip.route.length < 2 || trip.distanceM <= 0) return 0;
  const s = trip.route[0];
  const e = trip.route[trip.route.length - 1];
  return +Math.min(1, haversineM(s.lat, s.lon, e.lat, e.lon) / trip.distanceM).toFixed(3);
}

/** Number of significant direction changes (bearing change > 30° between segments). */
export function turnCount(trip: Trip): number {
  let turns = 0;
  let prevBearing: number | null = null;
  for (let i = 1; i < trip.route.length; i++) {
    const a = trip.route[i - 1];
    const b = trip.route[i];
    if (haversineM(a.lat, a.lon, b.lat, b.lon) < 5) continue; // ignore tiny jitter
    const bearing = bearingDeg(a.lat, a.lon, b.lat, b.lon);
    if (prevBearing != null) {
      let diff = Math.abs(bearing - prevBearing);
      if (diff > 180) diff = 360 - diff;
      if (diff > 30) turns++;
    }
    prevBearing = bearing;
  }
  return turns;
}

/** Ratio of average speed over the last 10% of distance to the first 10% (>1 = finished faster). */
export function firstLastSpeedRatio(trip: Trip): number {
  const r = trip.route;
  if (r.length < 4) return 1;
  const cum = [0];
  for (let i = 1; i < r.length; i++) cum.push(cum[i - 1] + haversineM(r[i - 1].lat, r[i - 1].lon, r[i].lat, r[i].lon));
  const total = cum[cum.length - 1];
  const seg = (loFrac: number, hiFrac: number) => {
    const loD = total * loFrac;
    const hiD = total * hiFrac;
    // li = last point at/before loD; hi = first point at/after hiD; ensure hi > li.
    let li = 0;
    while (li < r.length - 1 && cum[li + 1] <= loD) li++;
    let hi = 0;
    while (hi < r.length - 1 && cum[hi] < hiD) hi++;
    if (hi <= li) hi = Math.min(r.length - 1, li + 1);
    const dt = (r[hi].t - r[li].t) / 1000;
    return dt > 0 ? (cum[hi] - cum[li]) / dt : 0;
  };
  const first = seg(0, 0.1);
  const last = seg(0.9, 1);
  return first > 0 ? +(last / first).toFixed(2) : 1;
}
