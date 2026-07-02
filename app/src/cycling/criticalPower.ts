import { Trip } from '../types';
import { powerCurve } from '../stats/power';

/**
 * Critical-power (CP) / anaerobic work capacity (W′) model (features 1–7). Pure + testable.
 *
 * The 2-parameter hyperbolic model: P(t) = W′/t + CP, equivalently work = CP·t + W′.
 * We fit CP (slope) and W′ (intercept) by least squares of work-vs-time over the trip's
 * power-duration points.
 */
export interface CpFit {
  cp: number; // watts
  wPrime: number; // joules
  r2: number; // goodness of fit 0..1
  points: number;
}

export function fitCriticalPower(points: { sec: number; watts: number }[]): CpFit | null {
  const pts = points.filter((p) => p.sec > 0 && p.watts > 0);
  if (pts.length < 2) return null;
  const xs = pts.map((p) => p.sec);
  const ys = pts.map((p) => p.watts * p.sec); // work (J)
  const n = xs.length;
  const mx = xs.reduce((a, b) => a + b, 0) / n;
  const my = ys.reduce((a, b) => a + b, 0) / n;
  let num = 0, den = 0;
  for (let i = 0; i < n; i++) { num += (xs[i] - mx) * (ys[i] - my); den += (xs[i] - mx) ** 2; }
  const cp = den > 0 ? num / den : 0;
  const wPrime = my - cp * mx;
  // R² of the work-vs-time linear fit.
  let ssRes = 0, ssTot = 0;
  for (let i = 0; i < n; i++) {
    const pred = cp * xs[i] + wPrime;
    ssRes += (ys[i] - pred) ** 2;
    ssTot += (ys[i] - my) ** 2;
  }
  const r2 = ssTot > 0 ? Math.max(0, 1 - ssRes / ssTot) : 1;
  if (cp <= 0 || wPrime <= 0) return null;
  return { cp: Math.round(cp), wPrime: Math.round(wPrime), r2: +r2.toFixed(2), points: n };
}

/** Predicted sustainable power (W) for a duration. */
export function predictPower(cp: number, wPrime: number, sec: number): number {
  if (sec <= 0) return 0;
  return Math.round(wPrime / sec + cp);
}

/** Predicted time-to-exhaustion (s) at a given power, or Infinity if ≤ CP. */
export function predictDuration(cp: number, wPrime: number, watts: number): number {
  return watts > cp ? Math.round(wPrime / (watts - cp)) : Infinity;
}

/** FTP ≈ 95% of CP (common approximation). */
export function ftpFromCp(cp: number): number {
  return Math.round(cp * 0.95);
}

/** Fit CP/W′ from a trip's power-duration curve (bike trips). */
export function cpFromTrip(trip: Trip, massKg = 80): CpFit | null {
  if (trip.mode !== 'bike' && trip.mode !== 'vehicle') return null;
  const pts = powerCurve(trip, [60, 180, 300, 600, 1200], massKg);
  return fitCriticalPower(pts);
}

export function cpReliability(r2: number): string {
  return r2 >= 0.95 ? 'high' : r2 >= 0.8 ? 'moderate' : 'low';
}
