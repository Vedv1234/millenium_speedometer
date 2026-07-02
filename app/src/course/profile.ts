import { RoutePoint } from '../types';
import { haversineM } from '../trip/geo';
import { classifyClimb, ClimbCategory } from '../stats/climb';

/**
 * Course elevation/difficulty preview (features 1–5, 7). Pure + testable.
 */
export function courseElevationGainM(route: RoutePoint[]): number {
  let gain = 0;
  for (let i = 1; i < route.length; i++) {
    const a = route[i - 1].alt, b = route[i].alt;
    if (a != null && b != null && b - a > 1) gain += b - a;
  }
  return Math.round(gain);
}

export function courseLossM(route: RoutePoint[]): number {
  let loss = 0;
  for (let i = 1; i < route.length; i++) {
    const a = route[i - 1].alt, b = route[i].alt;
    if (a != null && b != null && a - b > 1) loss += a - b;
  }
  return Math.round(loss);
}

export function courseMaxGradePct(route: RoutePoint[]): number {
  let max = 0;
  for (let i = 1; i < route.length; i++) {
    const a = route[i - 1], b = route[i];
    if (a.alt == null || b.alt == null) continue;
    const horiz = haversineM(a.lat, a.lon, b.lat, b.lon);
    if (horiz < 5) continue;
    const g = Math.abs(((b.alt - a.alt) / horiz) * 100);
    if (g > max) max = g;
  }
  return +max.toFixed(1);
}

/** Difficulty 0–100 from length and climb density (m climbed per km). */
export function courseDifficultyScore(lengthM: number, elevationGainM: number): number {
  const km = lengthM / 1000;
  if (km <= 0) return 0;
  const climbPerKm = elevationGainM / km;
  const distScore = Math.min(50, km * 1.2);
  const climbScore = Math.min(50, climbPerKm * 2.5);
  return Math.round(Math.max(0, Math.min(100, distScore + climbScore)));
}

export function courseClimbCategory(route: RoutePoint[], lengthM: number): ClimbCategory {
  return classifyClimb(courseElevationGainM(route), lengthM);
}

/** Downsampled altitude series for an elevation sparkline. */
export function courseElevationSparkline(route: RoutePoint[], n = 24): number[] {
  const alts = route.filter((p) => p.alt != null).map((p) => p.alt as number);
  if (alts.length === 0) return [];
  if (alts.length <= n) return alts.map((v) => Math.round(v));
  const out: number[] = [];
  const bucket = alts.length / n;
  for (let i = 0; i < n; i++) out.push(Math.round(alts[Math.min(alts.length - 1, Math.floor(i * bucket))]));
  return out;
}
