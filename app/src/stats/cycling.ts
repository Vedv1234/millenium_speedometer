import { Trip } from '../types';
import { haversineM } from '../trip/geo';

/**
 * Cycling/vehicle power & climbing metrics (features 1–4). Physics-based estimates, pure
 * + testable. Power uses rolling resistance + aerodynamic drag + gravity on grade.
 */
const G = 9.81;
const CRR = 0.005; // rolling resistance coefficient
const RHO = 1.225; // air density kg/m^3
const CDA = 0.4; // drag area m^2 (rider+bike typical)

/** Instantaneous power (W) to move `massKg` at `speedMps` on a `gradePct` slope. */
export function cyclingPowerW(speedMps: number, gradePct: number, massKg = 80): number {
  if (speedMps <= 0) return 0;
  const grade = gradePct / 100;
  const fRoll = CRR * massKg * G;
  const fDrag = 0.5 * RHO * CDA * speedMps * speedMps;
  const fGrav = massKg * G * grade;
  return Math.max(0, (fRoll + fDrag + fGrav) * speedMps);
}

/** Total mechanical energy (kJ) over a trip by integrating power across segments. */
export function tripEnergyKJ(trip: Trip, massKg = 80): number {
  let joules = 0;
  for (let i = 1; i < trip.route.length; i++) {
    const a = trip.route[i - 1];
    const b = trip.route[i];
    const dt = (b.t - a.t) / 1000;
    if (dt <= 0) continue;
    const horiz = haversineM(a.lat, a.lon, b.lat, b.lon);
    const grade = a.alt != null && b.alt != null && horiz > 1 ? ((b.alt - a.alt) / horiz) * 100 : 0;
    joules += cyclingPowerW(b.speedMps, grade, massKg) * dt;
  }
  return Math.round(joules / 1000);
}

/** Vertical ascent metres per hour (climbing rate). */
export function vamMetersPerHour(trip: Trip): number {
  const hours = trip.durationMs / 3_600_000;
  return hours > 0 ? Math.round(trip.elevationGainM / hours) : 0;
}

/** Elevation gain per km of distance. */
export function climbRatePerKm(trip: Trip): number {
  const km = trip.distanceM / 1000;
  return km > 0.1 ? +(trip.elevationGainM / km).toFixed(1) : 0;
}
