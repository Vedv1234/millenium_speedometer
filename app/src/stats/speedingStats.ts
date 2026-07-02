import { Trip } from '../types';
import { haversineM } from '../trip/geo';

/**
 * Detailed over-the-limit statistics (feature 7). Pure + testable.
 * Complements the compliance percentage with how long, how far, and how far over.
 */
export interface SpeedingDetail {
  timeOverMs: number;
  distanceOverM: number;
  maxOverMps: number; // peak amount above the limit
}

export function speedingDetail(trip: Trip, limitMps: number): SpeedingDetail {
  const out: SpeedingDetail = { timeOverMs: 0, distanceOverM: 0, maxOverMps: 0 };
  if (limitMps <= 0) return out;
  const r = trip.route;
  for (let i = 1; i < r.length; i++) {
    const dt = r[i].t - r[i - 1].t;
    if (dt <= 0) continue;
    const v = (r[i].speedMps + r[i - 1].speedMps) / 2;
    if (v > limitMps) {
      out.timeOverMs += dt;
      out.distanceOverM += haversineM(r[i - 1].lat, r[i - 1].lon, r[i].lat, r[i].lon);
      out.maxOverMps = Math.max(out.maxOverMps, v - limitMps);
    }
  }
  out.distanceOverM = Math.round(out.distanceOverM);
  out.maxOverMps = +out.maxOverMps.toFixed(2);
  return out;
}
