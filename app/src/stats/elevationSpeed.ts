import { Trip } from '../types';
import { haversineM } from '../trip/geo';

/**
 * Average speed grouped by grade band (feature 4). Pure + testable.
 */
export interface GradeBandSpeed {
  uphillMps: number;
  flatMps: number;
  downhillMps: number;
}

export function speedByGradeBand(trip: Trip): GradeBandSpeed {
  const r = trip.route;
  let upD = 0, upT = 0, flD = 0, flT = 0, dnD = 0, dnT = 0;
  for (let i = 1; i < r.length; i++) {
    const a = r[i - 1], b = r[i];
    if (a.alt == null || b.alt == null) continue;
    const dt = (b.t - a.t) / 1000;
    if (dt <= 0) continue;
    const horiz = haversineM(a.lat, a.lon, b.lat, b.lon);
    if (horiz < 1) continue;
    const grade = ((b.alt - a.alt) / horiz) * 100;
    const v = (a.speedMps + b.speedMps) / 2;
    if (grade > 2) { upD += v * dt; upT += dt; }
    else if (grade < -2) { dnD += v * dt; dnT += dt; }
    else { flD += v * dt; flT += dt; }
  }
  return {
    uphillMps: upT > 0 ? +(upD / upT).toFixed(2) : 0,
    flatMps: flT > 0 ? +(flD / flT).toFixed(2) : 0,
    downhillMps: dnT > 0 ? +(dnD / dnT).toFixed(2) : 0,
  };
}
