import { haversineM } from '../trip/geo';

/**
 * Live gradient + climb-rate from a short buffer of recent fixes (features 1–3).
 * Pure + testable.
 */
export interface FixPoint {
  t: number;
  lat: number;
  lon: number;
  alt: number | null;
}

/** Instantaneous grade (%) over the buffer: rise / horizontal run. 0 if not computable. */
export function instantGradePct(points: FixPoint[]): number {
  if (points.length < 2) return 0;
  const a = points[0];
  const b = points[points.length - 1];
  if (a.alt == null || b.alt == null) return 0;
  const horiz = haversineM(a.lat, a.lon, b.lat, b.lon);
  if (horiz < 2) return 0;
  return +(((b.alt - a.alt) / horiz) * 100).toFixed(1);
}

export function gradeLabel(pct: number): string {
  if (pct >= 8) return 'steep climb';
  if (pct >= 3) return 'climbing';
  if (pct <= -8) return 'steep descent';
  if (pct <= -3) return 'descending';
  return 'flat';
}

/** Vertical ascent rate in metres/hour (VAM) over the buffer. */
export function climbRateMPerHour(points: FixPoint[]): number {
  if (points.length < 2) return 0;
  const a = points[0];
  const b = points[points.length - 1];
  if (a.alt == null || b.alt == null) return 0;
  const dh = b.alt - a.alt;
  const dtHr = (b.t - a.t) / 3600000;
  if (dtHr <= 0) return 0;
  return Math.round(dh / dtHr);
}
