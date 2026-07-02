import type { TripSummary } from '../storage/trips';
import { tripImpulse } from './loadTrend';

/**
 * Foster training-monotony and strain over the last 7 days (features 9, 10).
 * Pure + testable.
 *
 * Daily load = sum of per-trip impulse. Monotony = mean daily load / SD of daily load
 * (high = same every day, a known overtraining risk factor). Strain = weekly load ×
 * monotony.
 */
export interface MonotonyResult {
  monotony: number;
  strain: number;
  weeklyLoad: number;
}

export function trainingMonotony(trips: TripSummary[], now = Date.now()): MonotonyResult {
  const cutoff = now - 7 * 86400000;
  const daily = new Array(7).fill(0);
  for (const t of trips) {
    const ts = new Date(t.startedUtc).getTime();
    if (isNaN(ts) || ts < cutoff || ts > now) continue;
    const dayIdx = Math.min(6, Math.floor((now - ts) / 86400000));
    daily[dayIdx] += tripImpulse(t);
  }
  const weeklyLoad = +daily.reduce((a, b) => a + b, 0).toFixed(1);
  const mean = weeklyLoad / 7;
  const variance = daily.reduce((a, b) => a + (b - mean) ** 2, 0) / 7;
  const sd = Math.sqrt(variance);
  // Foster monotony = mean/SD. Perfectly uniform load (SD→0) is maximally monotonous,
  // so cap rather than divide by zero; zero load means no monotony.
  const MAX = 5;
  let monotony = 0;
  if (mean > 0) monotony = sd > 0.0001 ? Math.min(MAX, +(mean / sd).toFixed(2)) : MAX;
  const strain = +(weeklyLoad * monotony).toFixed(0);
  return { monotony, strain, weeklyLoad };
}
