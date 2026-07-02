import { Trip } from '../types';
import { haversineM } from '../trip/geo';
import { cyclingPowerW, tripEnergyKJ } from './cycling';

/**
 * Power-based cycling metrics (features 1–3). Pure + testable. Builds a per-segment power
 * series from speed + grade, then derives average power, normalized power, W/kg and
 * power-based calories.
 */
function segmentPowers(trip: Trip, massKg: number): { t: number; w: number; dt: number }[] {
  const out: { t: number; w: number; dt: number }[] = [];
  for (let i = 1; i < trip.route.length; i++) {
    const a = trip.route[i - 1];
    const b = trip.route[i];
    const dt = (b.t - a.t) / 1000;
    if (dt <= 0) continue;
    const horiz = haversineM(a.lat, a.lon, b.lat, b.lon);
    const grade = a.alt != null && b.alt != null && horiz > 1 ? ((b.alt - a.alt) / horiz) * 100 : 0;
    out.push({ t: b.t, w: cyclingPowerW(b.speedMps, grade, massKg), dt });
  }
  return out;
}

export function averagePowerW(trip: Trip, massKg = 80): number {
  const segs = segmentPowers(trip, massKg);
  let wsum = 0;
  let tsum = 0;
  for (const s of segs) {
    wsum += s.w * s.dt;
    tsum += s.dt;
  }
  return tsum > 0 ? Math.round(wsum / tsum) : 0;
}

export function powerToWeightWkg(trip: Trip, riderKg = 75, bikeKg = 8): number {
  return riderKg > 0 ? +(averagePowerW(trip, riderKg + bikeKg) / riderKg).toFixed(2) : 0;
}

/**
 * Normalized Power: 4th-root of the mean of the 4th power of a 30s rolling-average power
 * series. Weights surges more heavily than a plain average — the cycling standard.
 */
export function normalizedPowerW(trip: Trip, massKg = 80): number {
  const segs = segmentPowers(trip, massKg);
  if (segs.length < 2) return averagePowerW(trip, massKg);
  // 30s rolling average over the power series (time-based window).
  const rolled: number[] = [];
  let lo = 0;
  for (let hi = 0; hi < segs.length; hi++) {
    while (segs[hi].t - segs[lo].t > 30000 && lo < hi) lo++;
    let wsum = 0;
    let tsum = 0;
    for (let k = lo; k <= hi; k++) {
      wsum += segs[k].w * segs[k].dt;
      tsum += segs[k].dt;
    }
    rolled.push(tsum > 0 ? wsum / tsum : 0);
  }
  const mean4 = rolled.reduce((s, w) => s + w ** 4, 0) / rolled.length;
  return Math.round(Math.pow(mean4, 0.25));
}

/** Calories from mechanical work, accounting for ~24% human efficiency. */
export function caloriesFromPowerKcal(trip: Trip, massKg = 80): number {
  const kJ = tripEnergyKJ(trip, massKg);
  return Math.round(kJ / (0.24 * 4.184));
}

/** Best time-weighted average power sustained over `windowSec` (W). */
function bestAvgPower(segs: { t: number; w: number; dt: number }[], windowSec: number): number {
  if (segs.length === 0) return 0;
  let best = 0;
  let lo = 0;
  for (let hi = 0; hi < segs.length; hi++) {
    while (segs[hi].t - segs[lo].t > windowSec * 1000 && lo < hi) lo++;
    let wsum = 0;
    let tsum = 0;
    for (let k = lo; k <= hi; k++) {
      wsum += segs[k].w * segs[k].dt;
      tsum += segs[k].dt;
    }
    if (tsum >= windowSec * 0.8) best = Math.max(best, wsum / tsum);
  }
  return best;
}

/** Power-duration curve (feature 1): best average power for each duration (seconds). */
export function powerCurve(trip: Trip, durationsSec = [5, 60, 300, 1200], massKg = 80): { sec: number; watts: number }[] {
  const segs = segmentPowers(trip, massKg);
  return durationsSec.map((sec) => ({ sec, watts: Math.round(bestAvgPower(segs, sec)) }));
}

/** Estimated FTP (feature 2): 95% of best 20-minute power. */
export function estimateFTP(trip: Trip, massKg = 80): number {
  const segs = segmentPowers(trip, massKg);
  return Math.round(0.95 * bestAvgPower(segs, 1200));
}
