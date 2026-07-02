import { Trip } from '../types';
import { haversineM } from '../trip/geo';

/**
 * Split a trip into legs separated by long stops (feature 7). Pure + testable.
 * Useful for multi-stop journeys (e.g. errands) recorded as one trip.
 */
export interface Leg {
  index: number;
  distanceM: number;
  movingSec: number;
  stopAfterSec: number; // length of the stop that ended this leg (0 for the last)
}

export function tripLegs(trip: Trip, stopThresholdSec = 120): Leg[] {
  const r = trip.route;
  if (r.length < 2) return [];
  const legs: Leg[] = [];
  let dist = 0;
  let movingMs = 0;
  let stopMs = 0;
  const flush = (stopAfterSec: number) => {
    if (dist > 5 || movingMs > 1000) {
      legs.push({ index: legs.length + 1, distanceM: Math.round(dist), movingSec: Math.round(movingMs / 1000), stopAfterSec });
    }
    dist = 0; movingMs = 0;
  };
  for (let i = 1; i < r.length; i++) {
    const dt = r[i].t - r[i - 1].t;
    if (dt <= 0) continue;
    const v = (r[i].speedMps + r[i - 1].speedMps) / 2;
    if (v < 0.8) {
      stopMs += dt;
      if (stopMs / 1000 >= stopThresholdSec && (dist > 5 || movingMs > 1000)) {
        flush(Math.round(stopMs / 1000));
      }
    } else {
      if (stopMs > 0) stopMs = 0;
      dist += haversineM(r[i - 1].lat, r[i - 1].lon, r[i].lat, r[i].lon);
      movingMs += dt;
    }
  }
  flush(0);
  return legs;
}
