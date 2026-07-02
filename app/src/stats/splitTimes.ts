import { Trip } from '../types';
import { haversineM } from '../trip/geo';

/**
 * Cumulative split times at each distance mark (feature 12). Pure + testable.
 * Distinct from auto-splits (which give per-segment pace): this returns the elapsed
 * time when each whole `stepM` mark was reached, interpolated between points.
 */
export interface SplitTime {
  markM: number; // distance mark (m)
  elapsedSec: number; // elapsed time at that mark
}

export function splitTimesAtMarks(trip: Trip, stepM = 1000): SplitTime[] {
  const r = trip.route;
  if (r.length < 2 || stepM <= 0) return [];
  const out: SplitTime[] = [];
  let cum = 0;
  let nextMark = stepM;
  const t0 = r[0].t;
  for (let i = 1; i < r.length; i++) {
    const segLen = haversineM(r[i - 1].lat, r[i - 1].lon, r[i].lat, r[i].lon);
    const prevCum = cum;
    cum += segLen;
    while (cum >= nextMark) {
      // linear interpolation of time across this segment to the mark
      const frac = segLen > 0 ? (nextMark - prevCum) / segLen : 0;
      const t = r[i - 1].t + frac * (r[i].t - r[i - 1].t);
      out.push({ markM: nextMark, elapsedSec: Math.round((t - t0) / 1000) });
      nextMark += stepM;
    }
  }
  return out;
}
