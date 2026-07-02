import { Trip } from '../types';
import { haversineM } from '../trip/geo';

/**
 * Effort & pacing metrics (features 6–9). Pure + testable.
 */

/** Harsh events (accel/brake/corner/impact) per km. */
export function harshRatePerKm(trip: Trip): number {
  const km = trip.distanceM / 1000;
  return km > 0.1 ? +(trip.harshEvents.length / km).toFixed(2) : 0;
}

/**
 * Fatigue index: % the average speed dropped from the first third to the last third of
 * the trip (positive = slowed down / fatigued; negative = finished stronger).
 */
export function fatigueIndex(trip: Trip): number {
  const r = trip.route;
  if (r.length < 6) return 0;
  const third = Math.floor(r.length / 3);
  const avg = (lo: number, hi: number) => {
    const speeds = r.slice(lo, hi).map((p) => p.speedMps).filter((s) => s > 0.5);
    return speeds.length ? speeds.reduce((a, b) => a + b, 0) / speeds.length : 0;
  };
  const first = avg(0, third);
  const last = avg(r.length - third, r.length);
  return first > 0 ? +(((first - last) / first) * 100).toFixed(1) : 0;
}

/** Distance-weighted average speed (m/s): Σ(v·d) / Σd over segments. */
export function distanceWeightedAvgSpeed(trip: Trip): number {
  let vd = 0;
  let d = 0;
  for (let i = 1; i < trip.route.length; i++) {
    const seg = haversineM(trip.route[i - 1].lat, trip.route[i - 1].lon, trip.route[i].lat, trip.route[i].lon);
    vd += trip.route[i].speedMps * seg;
    d += seg;
  }
  return d > 0 ? +(vd / d).toFixed(2) : 0;
}

/**
 * Rough VO₂max estimate (feature 7) from the trip's best sustained speed, via a Daniels-style
 * velocity→VO₂ relation. Running only; returns 0 otherwise. Heuristic, labelled as an estimate.
 */
export function vo2maxEstimate(trip: Trip): number {
  if (trip.mode !== 'run') return 0;
  const vMetersPerMin = trip.maxSpeedMps * 60;
  if (vMetersPerMin <= 0) return 0;
  const vo2 = -4.6 + 0.182258 * vMetersPerMin + 0.000104 * vMetersPerMin * vMetersPerMin;
  return Math.round(Math.max(0, vo2));
}
