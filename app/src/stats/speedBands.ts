import { Trip } from '../types';

/**
 * Time spent in urban / rural / highway speed bands for vehicle trips (feature 5).
 * Bands (km/h): urban < 50, rural 50–90, highway > 90. Pure + testable.
 */
export interface SpeedBandTime {
  urbanMs: number;
  ruralMs: number;
  highwayMs: number;
}

export function speedBandTime(trip: Trip): SpeedBandTime {
  const out: SpeedBandTime = { urbanMs: 0, ruralMs: 0, highwayMs: 0 };
  for (let i = 1; i < trip.route.length; i++) {
    const dt = trip.route[i].t - trip.route[i - 1].t;
    if (dt <= 0) continue;
    const kmh = ((trip.route[i].speedMps + trip.route[i - 1].speedMps) / 2) * 3.6;
    if (kmh < 1) continue; // ignore stops
    if (kmh < 50) out.urbanMs += dt;
    else if (kmh <= 90) out.ruralMs += dt;
    else out.highwayMs += dt;
  }
  return out;
}
