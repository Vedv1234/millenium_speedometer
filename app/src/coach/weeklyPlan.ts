import type { TripSummary } from '../storage/trips';

/**
 * Generate a simple weekly training plan from recent volume (feature 6). Pure + testable.
 * Splits a target week into easy / long / interval / rest days following a common
 * polarized template, scaled to ~110% of the trailing 4-week weekly average.
 */
export interface PlannedSession {
  day: string;
  type: 'easy' | 'long' | 'intervals' | 'rest';
  targetKm: number;
}

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export function generateWeeklyPlan(trips: TripSummary[], now = Date.now()): PlannedSession[] {
  const cutoff = now - 28 * 86400000;
  const recentKm = trips
    .filter((t) => { const d = new Date(t.startedUtc).getTime(); return !isNaN(d) && d >= cutoff; })
    .reduce((s, t) => s + t.distanceM, 0) / 1000;
  const weeklyTarget = Math.max(10, Math.round((recentKm / 4) * 1.1));
  // Distribution: long 35%, intervals 20%, three easy days share the rest, two rest days.
  const longKm = +(weeklyTarget * 0.35).toFixed(1);
  const intervalKm = +(weeklyTarget * 0.2).toFixed(1);
  const easyKm = +((weeklyTarget - longKm - intervalKm) / 3).toFixed(1);
  const types: PlannedSession['type'][] = ['easy', 'intervals', 'easy', 'rest', 'easy', 'long', 'rest'];
  return DAYS.map((day, i) => {
    const type = types[i];
    const targetKm = type === 'rest' ? 0 : type === 'long' ? longKm : type === 'intervals' ? intervalKm : easyKm;
    return { day, type, targetKm };
  });
}
