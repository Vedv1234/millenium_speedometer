import { Trip, RoutePoint } from '../types';
import { haversineM } from '../trip/geo';
import { cyclingPowerW } from '../stats/cycling';
import { cpFromTrip } from './criticalPower';

/**
 * W′ balance (anaerobic-capacity "battery") over a ride — Skiba-style (features 1–6).
 * Pure + testable. Above CP, W′bal depletes by (P−CP)·dt; below CP it recovers toward
 * full with a load-dependent time constant.
 */
function recoveryTau(cp: number, power: number): number {
  // Skiba 2012 fit: τ = 546·e^(−0.01·D) + 316, where D = CP − P (the recovery intensity).
  const d = Math.max(0, cp - power);
  return 546 * Math.exp(-0.01 * d) + 316;
}

/** W′bal (J) at each route point, starting full. Can go negative when over-extended. */
export function wBalanceSeries(route: RoutePoint[], cp: number, wPrime: number, massKg = 80): number[] {
  if (route.length === 0 || wPrime <= 0) return [];
  const out: number[] = [wPrime];
  let bal = wPrime;
  for (let i = 1; i < route.length; i++) {
    const a = route[i - 1], b = route[i];
    const dt = (b.t - a.t) / 1000;
    if (dt <= 0) { out.push(bal); continue; }
    const horiz = haversineM(a.lat, a.lon, b.lat, b.lon);
    const grade = a.alt != null && b.alt != null && horiz > 1 ? ((b.alt - a.alt) / horiz) * 100 : 0;
    const power = cyclingPowerW(b.speedMps, grade, massKg);
    if (power > cp) {
      bal -= (power - cp) * dt;
    } else {
      const tau = recoveryTau(cp, power);
      bal += (wPrime - bal) * (1 - Math.exp(-dt / tau));
    }
    if (bal > wPrime) bal = wPrime;
    out.push(Math.round(bal));
  }
  return out;
}

export function minWBal(series: number[]): number {
  return series.length ? Math.min(...series) : 0;
}

/** How empty the battery got, 0–100 (100 = fully drained or beyond). */
export function wBalDepletionPct(series: number[], wPrime: number): number {
  if (wPrime <= 0 || series.length === 0) return 0;
  const lo = minWBal(series);
  return Math.round(Math.max(0, Math.min(100, ((wPrime - lo) / wPrime) * 100)));
}

/** Seconds spent below a fraction of full W′ (near-empty time). */
export function secondsBelowFraction(route: RoutePoint[], series: number[], wPrime: number, frac = 0.25): number {
  const threshold = wPrime * frac;
  let sec = 0;
  for (let i = 1; i < route.length && i < series.length; i++) {
    if (series[i] < threshold) sec += Math.max(0, (route[i].t - route[i - 1].t) / 1000);
  }
  return Math.round(sec);
}

/** Downsample the series to ~n points for a sparkline. */
export function wbalSparkline(series: number[], n = 24): number[] {
  if (series.length <= n) return series;
  const out: number[] = [];
  const bucket = series.length / n;
  for (let i = 0; i < n; i++) out.push(series[Math.min(series.length - 1, Math.floor(i * bucket))]);
  return out;
}

export interface WBalResult {
  cp: number;
  wPrime: number;
  minWBal: number;
  depletionPct: number;
  secondsNearEmpty: number;
  series: number[];
}

/** Full W′bal analysis for a trip (needs a CP fit; bike/vehicle only). */
export function wbalFromTrip(trip: Trip, massKg = 80): WBalResult | null {
  const fit = cpFromTrip(trip, massKg);
  if (!fit) return null;
  const series = wBalanceSeries(trip.route, fit.cp, fit.wPrime, massKg);
  if (series.length < 2) return null;
  return {
    cp: fit.cp,
    wPrime: fit.wPrime,
    minWBal: minWBal(series),
    depletionPct: wBalDepletionPct(series, fit.wPrime),
    secondsNearEmpty: secondsBelowFraction(trip.route, series, fit.wPrime),
    series,
  };
}

export function wbalLabel(pct: number): string {
  return pct >= 90 ? 'fully drained' : pct >= 60 ? 'heavily taxed' : pct >= 30 ? 'moderate' : 'light';
}
