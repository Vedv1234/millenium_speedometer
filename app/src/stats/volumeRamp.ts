import type { TripSummary } from '../storage/trips';
import { rollingDistanceM } from './timePatterns';

/**
 * Weekly volume ramp check (feature 15) — the "10% rule": ramping weekly distance more
 * than ~10% raises injury risk. Pure + testable.
 */
export interface VolumeRamp {
  thisWeekKm: number;
  lastWeekKm: number;
  rampPct: number;
  risky: boolean;
}

export function weeklyVolumeRamp(trips: TripSummary[], now = Date.now()): VolumeRamp {
  const thisWeekKm = rollingDistanceM(trips, 7, now) / 1000;
  const lastWeekKm = (rollingDistanceM(trips, 14, now) - rollingDistanceM(trips, 7, now)) / 1000;
  const rampPct = lastWeekKm > 0 ? Math.round(((thisWeekKm - lastWeekKm) / lastWeekKm) * 100) : 0;
  return {
    thisWeekKm: +thisWeekKm.toFixed(1),
    lastWeekKm: +lastWeekKm.toFixed(1),
    rampPct,
    risky: lastWeekKm > 5 && rampPct > 10,
  };
}
