import { Trip } from '../types';

/**
 * Kinetic energy, pre-stop deceleration, and stop-duration stats (features 10–12). Pure.
 */

/** Peak kinetic energy (kJ) = ½·m·v²_max. */
export function kineticEnergyPeakKJ(trip: Trip, massKg = 80): number {
  const vmax = Math.max(0, ...trip.route.map((p) => p.speedMps));
  return +((0.5 * massKg * vmax * vmax) / 1000).toFixed(1);
}

/** Average deceleration magnitude (m/s²) in the segments leading into a stop. */
export function averageDecelBeforeStops(trip: Trip): number {
  const decels: number[] = [];
  for (let i = 1; i < trip.route.length; i++) {
    const stopping = trip.route[i].speedMps < 0.8 && trip.route[i - 1].speedMps >= 0.8;
    const dt = (trip.route[i].t - trip.route[i - 1].t) / 1000;
    if (stopping && dt > 0) {
      const a = (trip.route[i].speedMps - trip.route[i - 1].speedMps) / dt;
      if (a < 0) decels.push(-a);
    }
  }
  return decels.length ? +(decels.reduce((a, b) => a + b, 0) / decels.length).toFixed(2) : 0;
}

/** Median duration (seconds) of stop episodes. */
export function medianStopDurationSec(trip: Trip): number {
  const durations: number[] = [];
  let runStart: number | null = null;
  let lastT = 0;
  for (const p of trip.route) {
    if (p.speedMps < 0.8) {
      if (runStart == null) runStart = p.t;
      lastT = p.t;
    } else if (runStart != null) {
      durations.push((lastT - runStart) / 1000);
      runStart = null;
    }
  }
  if (runStart != null) durations.push((lastT - runStart) / 1000);
  if (durations.length === 0) return 0;
  durations.sort((a, b) => a - b);
  return Math.round(durations[Math.floor(durations.length / 2)]);
}
