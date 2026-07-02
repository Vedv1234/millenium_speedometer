import { Trip } from '../types';
import { haversineM } from '../trip/geo';

/**
 * Average absolute grade of a trip (feature 7): total absolute altitude change divided by
 * horizontal distance, as a percentage. A flat city drive ~0%, a hilly run is higher. Pure.
 */
export function averageGradePct(trip: Trip): number {
  let absAlt = 0;
  let horiz = 0;
  for (let i = 1; i < trip.route.length; i++) {
    const a = trip.route[i - 1];
    const b = trip.route[i];
    if (a.alt != null && b.alt != null) absAlt += Math.abs(b.alt - a.alt);
    horiz += haversineM(a.lat, a.lon, b.lat, b.lon);
  }
  return horiz > 0 ? +((absAlt / horiz) * 100).toFixed(1) : 0;
}
