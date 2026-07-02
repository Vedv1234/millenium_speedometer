import { Trip } from '../types';

/**
 * Driving-style scoring (features 2, 3, 4, 8). Pure + testable.
 */

/** RMS of a subset of accelerations → smoothness score 0–100 (higher = smoother). */
function smoothnessFrom(trip: Trip, sign: 1 | -1): number {
  const r = trip.route;
  const vals: number[] = [];
  for (let i = 1; i < r.length; i++) {
    const dt = (r[i].t - r[i - 1].t) / 1000;
    if (dt <= 0) continue;
    const a = (r[i].speedMps - r[i - 1].speedMps) / dt;
    if (sign === 1 && a > 0.05) vals.push(a);
    else if (sign === -1 && a < -0.05) vals.push(-a);
  }
  if (vals.length === 0) return 100;
  const rms = Math.sqrt(vals.reduce((s, v) => s + v * v, 0) / vals.length);
  // 0 m/s² → 100, ~3 m/s² → ~0
  return Math.round(Math.max(0, Math.min(100, 100 - (rms / 3) * 100)));
}

/** Acceleration smoothness 0–100 (feature 3). */
export function accelerationScore(trip: Trip): number {
  return smoothnessFrom(trip, 1);
}

/** Braking smoothness 0–100 (feature 2). */
export function brakingScore(trip: Trip): number {
  return smoothnessFrom(trip, -1);
}

/** Moving pace in seconds per km, excluding time spent stopped (feature 4). */
export function movingPaceSecPerKm(trip: Trip): number {
  const r = trip.route;
  let movingS = 0, movingM = 0;
  for (let i = 1; i < r.length; i++) {
    const dt = (r[i].t - r[i - 1].t) / 1000;
    if (dt <= 0) continue;
    const v = (r[i].speedMps + r[i - 1].speedMps) / 2;
    if (v < 0.8) continue;
    movingS += dt;
    movingM += v * dt;
  }
  const km = movingM / 1000;
  return km > 0 ? Math.round(movingS / km) : 0;
}

export type DriveStyle = 'eco' | 'normal' | 'aggressive';

/** Overall driving-style label from accel/braking smoothness (feature 8). */
export function driveStyle(trip: Trip): DriveStyle {
  const avg = (accelerationScore(trip) + brakingScore(trip)) / 2;
  if (avg >= 80) return 'eco';
  if (avg >= 55) return 'normal';
  return 'aggressive';
}
