/**
 * Flow-field aggregation (round 83). Turns the per-feature Lucas–Kanade vectors into robust
 * scene-level statistics (median/mean flow, magnitude spread) used by the ego-speed and
 * focus-of-expansion estimators. Pure + testable.
 */
import { Flow } from './lucasKanade';

export interface FlowVector {
  x: number; // feature location
  y: number;
  u: number; // displacement
  v: number;
}

export function flowMagnitude(f: Flow): number {
  return Math.hypot(f.u, f.v);
}

function med(arr: number[]): number {
  if (arr.length === 0) return 0;
  const s = [...arr].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

/** Component-wise median flow (robust to outlier tracks). */
export function medianFlow(vs: FlowVector[]): Flow {
  return { u: med(vs.map((v) => v.u)), v: med(vs.map((v) => v.v)) };
}

/** Component-wise mean flow. */
export function meanFlow(vs: FlowVector[]): Flow {
  if (vs.length === 0) return { u: 0, v: 0 };
  let su = 0;
  let sv = 0;
  for (const v of vs) {
    su += v.u;
    sv += v.v;
  }
  return { u: su / vs.length, v: sv / vs.length };
}

export interface MagnitudeStats {
  median: number;
  mean: number;
  max: number;
}

export function magnitudeStats(vs: FlowVector[]): MagnitudeStats {
  if (vs.length === 0) return { median: 0, mean: 0, max: 0 };
  const mags = vs.map((v) => Math.hypot(v.u, v.v));
  return {
    median: med(mags),
    mean: mags.reduce((a, b) => a + b, 0) / mags.length,
    max: Math.max(...mags),
  };
}
