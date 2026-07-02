import { Trip } from '../types';

/**
 * Night-driving detection (feature 6). Pure + testable.
 * "Night" = local clock hour before 6am or at/after 8pm, weighted by segment time.
 */
function isNightHour(h: number): boolean {
  return h < 6 || h >= 20;
}

/** Fraction (0..1) of the trip's elapsed time spent in night hours. */
export function nightFraction(trip: Trip): number {
  const r = trip.route;
  if (r.length < 2) {
    if (r.length === 1) return isNightHour(new Date(r[0].t).getHours()) ? 1 : 0;
    return 0;
  }
  let night = 0, total = 0;
  for (let i = 1; i < r.length; i++) {
    const dt = (r[i].t - r[i - 1].t) / 1000;
    if (dt <= 0) continue;
    total += dt;
    if (isNightHour(new Date(r[i].t).getHours())) night += dt;
  }
  return total > 0 ? +(night / total).toFixed(2) : 0;
}

/** True if the majority of the trip happened at night. */
export function isNightTrip(trip: Trip): boolean {
  return nightFraction(trip) >= 0.5;
}
