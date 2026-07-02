import { Trip } from '../types';

/**
 * Average speed in each third of the trip's duration + a pacing label (feature 5).
 * Pure + testable.
 */
export interface ThirdsSplit {
  thirds: number[]; // avg m/s for [start, middle, end]
  shape: 'even' | 'fading' | 'building' | 'u-shaped' | 'mixed';
}

export function thirdsSplit(trip: Trip): ThirdsSplit {
  const r = trip.route;
  if (r.length < 2) return { thirds: [0, 0, 0], shape: 'even' };
  const t0 = r[0].t;
  const span = r[r.length - 1].t - t0;
  if (span <= 0) return { thirds: [0, 0, 0], shape: 'even' };
  const sum = [0, 0, 0];
  const dur = [0, 0, 0];
  for (let i = 1; i < r.length; i++) {
    const dt = (r[i].t - r[i - 1].t) / 1000;
    if (dt <= 0) continue;
    const mid = (r[i].t + r[i - 1].t) / 2 - t0;
    let k = Math.floor((mid / span) * 3);
    if (k > 2) k = 2;
    if (k < 0) k = 0;
    const v = (r[i].speedMps + r[i - 1].speedMps) / 2;
    sum[k] += v * dt;
    dur[k] += dt;
  }
  const thirds = sum.map((s, i) => (dur[i] > 0 ? +(s / dur[i]).toFixed(2) : 0));
  const [a, b, c] = thirds;
  const avg = (a + b + c) / 3 || 1;
  const tol = 0.05 * avg; // 5% tolerance
  let shape: ThirdsSplit['shape'] = 'mixed';
  if (Math.abs(a - b) <= tol && Math.abs(b - c) <= tol) shape = 'even';
  else if (a > b + tol && b > c + tol) shape = 'fading';
  else if (c > b + tol && b > a + tol) shape = 'building';
  else if (a > b + tol && c > b + tol) shape = 'u-shaped';
  return { thirds, shape };
}
