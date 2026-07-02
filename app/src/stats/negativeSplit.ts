import { Trip } from '../types';
import { haversineM } from '../trip/geo';

/**
 * Negative-split analysis (feature 4): did you cover the second half of the distance faster
 * than the first? A hallmark of good pacing. Compares the average speed of each half by
 * splitting at the halfway distance. Pure + testable.
 */
export interface SplitHalves {
  firstAvgMps: number;
  secondAvgMps: number;
  negative: boolean; // true if second half faster
}

export function negativeSplit(trip: Trip): SplitHalves {
  const r = trip.route;
  if (r.length < 3) return { firstAvgMps: 0, secondAvgMps: 0, negative: false };
  const cum = [0];
  for (let i = 1; i < r.length; i++) cum.push(cum[i - 1] + haversineM(r[i - 1].lat, r[i - 1].lon, r[i].lat, r[i].lon));
  const total = cum[cum.length - 1];
  const half = total / 2;
  let mid = 1;
  while (mid < r.length - 1 && cum[mid] < half) mid++;

  const avg = (loi: number, hii: number) => {
    const dist = cum[hii] - cum[loi];
    const time = (r[hii].t - r[loi].t) / 1000;
    return time > 0 ? dist / time : 0;
  };
  const firstAvgMps = avg(0, mid);
  const secondAvgMps = avg(mid, r.length - 1);
  return { firstAvgMps, secondAvgMps, negative: secondAvgMps > firstAvgMps };
}
