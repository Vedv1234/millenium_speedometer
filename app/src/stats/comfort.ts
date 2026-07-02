import { Trip } from '../types';
import { haversineM } from '../trip/geo';

/**
 * Comfort / effort metrics (features 7–9). Pure + testable.
 */

/**
 * Cornering intensity 0–100 from harsh 'corner' events, weighted by magnitude and
 * normalized per km (feature 7). 0 = no harsh cornering.
 */
export function corneringIntensity(trip: Trip): number {
  const corners = trip.harshEvents.filter((e) => e.kind === 'corner');
  if (corners.length === 0) return 0;
  const km = Math.max(0.1, trip.distanceM / 1000);
  const avgMag = corners.reduce((a, b) => a + b.magnitude, 0) / corners.length;
  const perKm = corners.length / km;
  // scale: ~4 m/s² lateral and 1/km maps toward the high end
  const score = (avgMag / 6) * 50 + Math.min(50, perKm * 25);
  return Math.round(Math.max(0, Math.min(100, score)));
}

export interface SegmentSmoothness {
  index: number;
  smoothness: number; // 0..100, higher = steadier within the km
}

/** Per-unit (km/mi) smoothness from in-segment speed variation (feature 8). */
export function segmentSmoothness(trip: Trip, unitM = 1000): SegmentSmoothness[] {
  const r = trip.route;
  const out: SegmentSmoothness[] = [];
  if (r.length < 2) return out;
  let dist = 0;
  let bucket = 0;
  let speeds: number[] = [];
  for (let i = 1; i < r.length; i++) {
    dist += haversineM(r[i - 1].lat, r[i - 1].lon, r[i].lat, r[i].lon);
    speeds.push(r[i].speedMps);
    if (dist >= (bucket + 1) * unitM) {
      out.push({ index: bucket + 1, smoothness: smoothnessOf(speeds) });
      bucket++;
      speeds = [];
    }
  }
  if (speeds.length > 1) out.push({ index: bucket + 1, smoothness: smoothnessOf(speeds) });
  return out;
}

function smoothnessOf(speeds: number[]): number {
  if (speeds.length < 2) return 100;
  const mean = speeds.reduce((a, b) => a + b, 0) / speeds.length;
  if (mean <= 0) return 100;
  const variance = speeds.reduce((a, b) => a + (b - mean) ** 2, 0) / speeds.length;
  const cv = Math.sqrt(variance) / mean; // coefficient of variation
  return Math.round(Math.max(0, Math.min(100, (1 - cv) * 100)));
}

/**
 * "Suffer score" 0–100 (feature 9): combines duration, climbing and high-speed
 * effort into a single relative-difficulty number for the ride.
 */
export function sufferScore(trip: Trip): number {
  const hours = trip.durationMs / 3600000;
  const climbFactor = trip.elevationGainM / 100; // per 100m
  const speedFactor = (trip.avgSpeedMps / Math.max(1, trip.maxSpeedMps)) * 10;
  const raw = hours * 25 + climbFactor * 5 + speedFactor;
  return Math.round(Math.max(0, Math.min(100, raw)));
}
