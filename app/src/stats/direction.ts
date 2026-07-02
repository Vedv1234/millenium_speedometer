import { Trip } from '../types';
import { haversineM, bearingDeg } from '../trip/geo';

/**
 * 8-point bearing histogram (feature 9): how much distance was travelled in each compass
 * direction. Reveals predominant direction of travel. Pure + testable.
 */
const DIRS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];

export function bearingHistogram(trip: Trip): { label: string; meters: number }[] {
  const bins = new Array(8).fill(0);
  for (let i = 1; i < trip.route.length; i++) {
    const a = trip.route[i - 1];
    const b = trip.route[i];
    const d = haversineM(a.lat, a.lon, b.lat, b.lon);
    if (d < 3) continue;
    const idx = Math.round(bearingDeg(a.lat, a.lon, b.lat, b.lon) / 45) % 8;
    bins[idx] += d;
  }
  return DIRS.map((label, i) => ({ label, meters: Math.round(bins[i]) }));
}
