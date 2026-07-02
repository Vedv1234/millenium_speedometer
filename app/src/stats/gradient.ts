import { Trip } from '../types';
import { haversineM } from '../trip/geo';

/**
 * Gradient distribution and descent-control metrics (features 1, 5). Pure + testable.
 */
export interface GradientBand {
  label: string;
  seconds: number;
  distanceM: number;
}

/** Time + distance spent in steep-down / down / flat / up / steep-up gradient bands. */
export function gradientBands(trip: Trip): GradientBand[] {
  const labels = ['≤-8%', '-8..-3%', 'flat', '3..8%', '≥8%'];
  const out = labels.map((label) => ({ label, seconds: 0, distanceM: 0 }));
  const r = trip.route;
  for (let i = 1; i < r.length; i++) {
    const a = r[i - 1], b = r[i];
    if (a.alt == null || b.alt == null) continue;
    const horiz = haversineM(a.lat, a.lon, b.lat, b.lon);
    if (horiz < 1) continue;
    const dt = (b.t - a.t) / 1000;
    const grade = ((b.alt - a.alt) / horiz) * 100;
    let bucket: number;
    if (grade <= -8) bucket = 0;
    else if (grade < -3) bucket = 1;
    else if (grade <= 3) bucket = 2;
    else if (grade < 8) bucket = 3;
    else bucket = 4;
    out[bucket].seconds += Math.max(0, dt);
    out[bucket].distanceM += horiz;
  }
  return out.map((b) => ({ ...b, seconds: +b.seconds.toFixed(1), distanceM: Math.round(b.distanceM) }));
}

/**
 * Descent-control score 0–100 (feature 5): on downhill segments, rewards steady speed
 * (good control/braking) and penalizes runaway acceleration. 100 if no descents.
 */
export function descentControlScore(trip: Trip): number {
  const r = trip.route;
  let goodT = 0, totalT = 0;
  for (let i = 1; i < r.length; i++) {
    const a = r[i - 1], b = r[i];
    if (a.alt == null || b.alt == null) continue;
    const dt = (b.t - a.t) / 1000;
    if (dt <= 0) continue;
    if (b.alt - a.alt < -0.5) {
      totalT += dt;
      const accel = (b.speedMps - a.speedMps) / dt;
      if (accel < 0.6) goodT += dt; // not accelerating hard downhill
    }
  }
  return totalT > 0 ? Math.round((goodT / totalT) * 100) : 100;
}
