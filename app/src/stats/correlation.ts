import { Trip } from '../types';
import { haversineM } from '../trip/geo';

/**
 * Grade-vs-speed correlation (feature 3). Pure + testable.
 * Linear regression of speed (m/s) against grade (%) over the route's segments —
 * the slope tells you how much speed you lose (or gain) per percent of gradient.
 */
export interface GradeSpeedFit {
  slopeMpsPerPct: number; // speed change per +1% grade (usually negative)
  samples: number;
  r: number; // Pearson correlation, -1..1
}

export function gradeSpeedCorrelation(trip: Trip): GradeSpeedFit {
  const r = trip.route;
  const xs: number[] = []; // grade %
  const ys: number[] = []; // speed m/s
  for (let i = 1; i < r.length; i++) {
    const a = r[i - 1], b = r[i];
    if (a.alt == null || b.alt == null) continue;
    const horiz = haversineM(a.lat, a.lon, b.lat, b.lon);
    if (horiz < 2) continue;
    const dt = (b.t - a.t) / 1000;
    if (dt <= 0) continue;
    xs.push(((b.alt - a.alt) / horiz) * 100);
    ys.push((a.speedMps + b.speedMps) / 2);
  }
  const n = xs.length;
  if (n < 3) return { slopeMpsPerPct: 0, samples: n, r: 0 };
  const mx = xs.reduce((a, b) => a + b, 0) / n;
  const my = ys.reduce((a, b) => a + b, 0) / n;
  let sxy = 0, sxx = 0, syy = 0;
  for (let i = 0; i < n; i++) {
    const dx = xs[i] - mx, dy = ys[i] - my;
    sxy += dx * dy; sxx += dx * dx; syy += dy * dy;
  }
  const slope = sxx > 0 ? sxy / sxx : 0;
  const denom = Math.sqrt(sxx * syy);
  const corr = denom > 0 ? sxy / denom : 0;
  return { slopeMpsPerPct: +slope.toFixed(3), samples: n, r: +corr.toFixed(2) };
}
