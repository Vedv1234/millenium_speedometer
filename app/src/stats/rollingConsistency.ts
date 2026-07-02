import { Trip } from '../types';

/**
 * Rolling-window speed consistency 0–100 (feature 6). Pure + testable.
 *
 * Distinct from the whole-trip steadiness index: this averages the coefficient of
 * variation within sliding time windows, so a ride that's locally steady but globally
 * varied (e.g. steady climbs then steady descents) still scores well.
 */
export function rollingSpeedCv(trip: Trip, windowSec = 30): number {
  const r = trip.route.filter((p) => p.speedMps >= 0);
  if (r.length < 4) return 100;
  const winMs = windowSec * 1000;
  const cvs: number[] = [];
  let start = 0;
  for (let end = 0; end < r.length; end++) {
    while (r[end].t - r[start].t > winMs && start < end - 1) start++;
    if (r[end].t - r[start].t < winMs * 0.5) continue; // need a reasonably full window
    const seg = r.slice(start, end + 1).map((p) => p.speedMps);
    const mean = seg.reduce((a, b) => a + b, 0) / seg.length;
    if (mean <= 0.3) continue; // ignore stopped windows
    const variance = seg.reduce((a, b) => a + (b - mean) ** 2, 0) / seg.length;
    cvs.push(Math.sqrt(variance) / mean);
  }
  if (cvs.length === 0) return 100;
  const avgCv = cvs.reduce((a, b) => a + b, 0) / cvs.length;
  return Math.round(Math.max(0, Math.min(100, (1 - avgCv) * 100)));
}
