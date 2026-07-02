import type { TripSummary } from '../storage/trips';

/**
 * Structured weekly recap with highlights (feature 6). Pure + testable.
 */
export interface WeeklyRecap {
  trips: number;
  distanceM: number;
  movingMs: number;
  elevationGainM: number;
  bestTrip: { id: string; distanceM: number; name?: string } | null;
  vsPriorWeekPct: number; // distance change vs the previous 7 days
}

export function weeklyRecap(trips: TripSummary[], now = Date.now()): WeeklyRecap {
  const weekCut = now - 7 * 86400000;
  const priorCut = now - 14 * 86400000;
  let distanceM = 0, movingMs = 0, elevationGainM = 0, priorM = 0;
  let bestTrip: WeeklyRecap['bestTrip'] = null;
  let trips7 = 0;
  for (const t of trips) {
    const ts = new Date(t.startedUtc).getTime();
    if (isNaN(ts)) continue;
    if (ts >= weekCut && ts <= now) {
      trips7 += 1;
      distanceM += t.distanceM;
      movingMs += t.durationMs;
      elevationGainM += t.elevationGainM;
      if (!bestTrip || t.distanceM > bestTrip.distanceM) bestTrip = { id: t.id, distanceM: Math.round(t.distanceM), name: t.name };
    } else if (ts >= priorCut && ts < weekCut) {
      priorM += t.distanceM;
    }
  }
  const vsPriorWeekPct = priorM > 0 ? Math.round(((distanceM - priorM) / priorM) * 100) : 0;
  return { trips: trips7, distanceM: Math.round(distanceM), movingMs, elevationGainM: Math.round(elevationGainM), bestTrip, vsPriorWeekPct };
}
