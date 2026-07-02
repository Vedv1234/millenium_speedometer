import { Trip } from '../types';

/**
 * Stop analysis (feature 2): counts distinct stop episodes (speed dropping below a
 * threshold after moving) and stops per km. Pure + testable.
 */
const MOVING_MPS = 0.8;

export function stopCount(trip: Trip): number {
  let stops = 0;
  let moving = false;
  for (const p of trip.route) {
    if (p.speedMps > MOVING_MPS) {
      moving = true;
    } else if (moving) {
      stops++;
      moving = false;
    }
  }
  return stops;
}

export function stopsPerKm(trip: Trip): number {
  const km = trip.distanceM / 1000;
  return km > 0.1 ? stopCount(trip) / km : 0;
}
