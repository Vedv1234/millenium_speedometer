import { Trip } from '../types';
import { caloriesFor } from './tripAnalytics';

/**
 * Round-16 advanced per-trip effort metrics (features 1–8). All pure + testable.
 */

/** Count of acceleration surges exceeding a threshold (m/s²) between samples. */
export function surgeCount(trip: Trip, thresholdMps2 = 1.5): number {
  const r = trip.route;
  let n = 0;
  for (let i = 1; i < r.length; i++) {
    const dt = (r[i].t - r[i - 1].t) / 1000;
    if (dt <= 0) continue;
    const a = (r[i].speedMps - r[i - 1].speedMps) / dt;
    if (a >= thresholdMps2) n++;
  }
  return n;
}

/** Count of short bursts reaching >= 90% of the trip's max speed (after being below 70%). */
export function sprintCount(trip: Trip): number {
  const r = trip.route;
  const vmax = Math.max(0, ...r.map((p) => p.speedMps));
  if (vmax <= 0) return 0;
  const hi = 0.9 * vmax;
  const lo = 0.7 * vmax;
  let n = 0;
  let armed = true;
  for (const p of r) {
    if (armed && p.speedMps >= hi) { n++; armed = false; }
    else if (!armed && p.speedMps < lo) armed = true;
  }
  return n;
}

/**
 * Ratio of average climbing speed to average descending speed (feature 3).
 * >1 means faster uphill than down (unusual); <1 typical. 0 if no graded segments.
 */
export function climbDescentSpeedRatio(trip: Trip): number {
  const r = trip.route;
  let upSum = 0, upT = 0, downSum = 0, downT = 0;
  for (let i = 1; i < r.length; i++) {
    const a = r[i - 1], b = r[i];
    if (a.alt == null || b.alt == null) continue;
    const dt = (b.t - a.t) / 1000;
    if (dt <= 0) continue;
    const v = (a.speedMps + b.speedMps) / 2;
    const dAlt = b.alt - a.alt;
    if (dAlt > 0.5) { upSum += v * dt; upT += dt; }
    else if (dAlt < -0.5) { downSum += v * dt; downT += dt; }
  }
  if (upT === 0 || downT === 0) return 0;
  const up = upSum / upT, down = downSum / downT;
  return down > 0 ? +(up / down).toFixed(2) : 0;
}

/** Stop→go transitions per km — a congestion / stop-and-go index (feature 4). */
export function stopGoIndex(trip: Trip): number {
  const r = trip.route;
  let transitions = 0;
  let stopped = false;
  for (const p of r) {
    if (!stopped && p.speedMps < 0.8) stopped = true;
    else if (stopped && p.speedMps >= 2) { transitions++; stopped = false; }
  }
  const km = trip.distanceM / 1000;
  return km > 0 ? +(transitions / km).toFixed(2) : 0;
}

/** Energy expenditure rate in kcal per hour (feature 5). */
export function energyRateKcalPerHour(trip: Trip, weightKg = 70): number {
  const hours = trip.durationMs / 3600000;
  return hours > 0 ? Math.round(caloriesFor(trip, weightKg) / hours) : 0;
}

/**
 * Speed "predictability" 0–100 from the Shannon entropy of the speed histogram
 * (feature 6). 100 = very steady/predictable, low = erratic.
 */
export function speedEntropy(trip: Trip): number {
  const r = trip.route.filter((p) => p.speedMps >= 0);
  if (r.length < 2) return 100;
  const vmax = Math.max(...r.map((p) => p.speedMps));
  if (vmax <= 0) return 100;
  const bins = 8;
  const counts = new Array(bins).fill(0);
  for (const p of r) {
    let b = Math.floor((p.speedMps / vmax) * bins);
    if (b >= bins) b = bins - 1;
    counts[b]++;
  }
  const total = r.length;
  let h = 0;
  for (const c of counts) {
    if (c === 0) continue;
    const pr = c / total;
    h -= pr * Math.log2(pr);
  }
  const norm = h / Math.log2(bins); // 0..1, higher = more spread
  return Math.round((1 - norm) * 100);
}

/** Percentage of moving time spent above the trip's average speed (feature 7). */
export function timeAboveAvgSpeedPct(trip: Trip): number {
  const r = trip.route;
  let above = 0, moving = 0;
  for (let i = 1; i < r.length; i++) {
    const dt = (r[i].t - r[i - 1].t) / 1000;
    if (dt <= 0) continue;
    const v = (r[i].speedMps + r[i - 1].speedMps) / 2;
    if (v < 0.5) continue;
    moving += dt;
    if (v > trip.avgSpeedMps) above += dt;
  }
  return moving > 0 ? Math.round((above / moving) * 100) : 0;
}

/**
 * Flow score 0–100 (feature 8): fraction of moving time spent cruising steadily
 * (|acceleration| < 0.5 m/s²). Higher = smoother, more continuous riding.
 */
export function flowScore(trip: Trip): number {
  const r = trip.route;
  let steady = 0, moving = 0;
  for (let i = 1; i < r.length; i++) {
    const dt = (r[i].t - r[i - 1].t) / 1000;
    if (dt <= 0) continue;
    const v = (r[i].speedMps + r[i - 1].speedMps) / 2;
    if (v < 0.5) continue;
    moving += dt;
    const a = Math.abs((r[i].speedMps - r[i - 1].speedMps) / dt);
    if (a < 0.5) steady += dt;
  }
  return moving > 0 ? Math.round((steady / moving) * 100) : 0;
}
