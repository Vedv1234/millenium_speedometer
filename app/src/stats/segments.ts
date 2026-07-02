import { Trip } from '../types';

/**
 * Speed-regime segmentation, pacing-shape splits and time-to-peak (features 4–6).
 * All pure + testable.
 */
export type Regime = 'stopped' | 'accel' | 'cruise' | 'decel';
export interface RegimeBucket {
  regime: Regime;
  seconds: number;
  fraction: number; // 0..1 of total time
}

/** Classify each segment as stopped/accelerating/cruising/decelerating and total time per regime. */
export function speedRegimeSegments(trip: Trip): RegimeBucket[] {
  const r = trip.route;
  const totals: Record<Regime, number> = { stopped: 0, accel: 0, cruise: 0, decel: 0 };
  let total = 0;
  for (let i = 1; i < r.length; i++) {
    const dt = (r[i].t - r[i - 1].t) / 1000;
    if (dt <= 0) continue;
    const v = (r[i].speedMps + r[i - 1].speedMps) / 2;
    const a = (r[i].speedMps - r[i - 1].speedMps) / dt;
    let reg: Regime;
    if (v < 0.8) reg = 'stopped';
    else if (a > 0.4) reg = 'accel';
    else if (a < -0.4) reg = 'decel';
    else reg = 'cruise';
    totals[reg] += dt;
    total += dt;
  }
  const order: Regime[] = ['stopped', 'accel', 'cruise', 'decel'];
  return order.map((regime) => ({
    regime,
    seconds: +totals[regime].toFixed(1),
    fraction: total > 0 ? +(totals[regime] / total).toFixed(3) : 0,
  }));
}

/** Average speed (m/s) in each quarter of the trip's duration — reveals pacing shape. */
export function quarterSplits(trip: Trip): number[] {
  const r = trip.route;
  if (r.length < 2) return [0, 0, 0, 0];
  const t0 = r[0].t;
  const span = r[r.length - 1].t - t0;
  if (span <= 0) return [0, 0, 0, 0];
  const sum = [0, 0, 0, 0];
  const dur = [0, 0, 0, 0];
  for (let i = 1; i < r.length; i++) {
    const dt = (r[i].t - r[i - 1].t) / 1000;
    if (dt <= 0) continue;
    const mid = (r[i].t + r[i - 1].t) / 2 - t0;
    let q = Math.floor((mid / span) * 4);
    if (q > 3) q = 3;
    if (q < 0) q = 0;
    const v = (r[i].speedMps + r[i - 1].speedMps) / 2;
    sum[q] += v * dt;
    dur[q] += dt;
  }
  return sum.map((s, i) => (dur[i] > 0 ? +(s / dur[i]).toFixed(2) : 0));
}

/** Seconds from trip start until the maximum speed is first reached (feature 6). */
export function timeToPeakSpeedSec(trip: Trip): number {
  const r = trip.route;
  if (r.length === 0) return 0;
  let max = -Infinity;
  let tPeak = r[0].t;
  for (const p of r) {
    if (p.speedMps > max) { max = p.speedMps; tPeak = p.t; }
  }
  return +((tPeak - r[0].t) / 1000).toFixed(1);
}
