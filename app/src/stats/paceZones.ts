import { Trip } from '../types';

/**
 * Time-in-pace-zone distribution for pedestrian trips (feature 5). Buckets each segment's
 * duration into easy / moderate / hard / sprint speed bands (m/s). Pure + testable.
 */
export interface PaceZone {
  label: string;
  seconds: number;
}

const BANDS = [
  { label: 'easy', max: 2.2 },
  { label: 'moderate', max: 3.3 },
  { label: 'hard', max: 4.5 },
  { label: 'sprint', max: Infinity },
];

export function paceZones(trip: Trip): PaceZone[] {
  const out = BANDS.map((b) => ({ label: b.label, seconds: 0 }));
  for (let i = 1; i < trip.route.length; i++) {
    const dt = (trip.route[i].t - trip.route[i - 1].t) / 1000;
    if (dt <= 0) continue;
    const v = (trip.route[i].speedMps + trip.route[i - 1].speedMps) / 2;
    if (v < 0.5) continue; // ignore stopped time
    const idx = BANDS.findIndex((b) => v < b.max);
    out[idx === -1 ? BANDS.length - 1 : idx].seconds += dt;
  }
  return out;
}
