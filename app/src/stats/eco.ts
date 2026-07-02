import { Trip } from '../types';
import { movingStoppedSplit } from './tripAnalytics';

/**
 * Eco-driving score and idle fuel waste (features 4 & 5). Pure + testable.
 *
 * Eco score (0..100) penalises harsh accel/brake events and excessive speed variance —
 * the behaviours that hurt fuel economy — independent of the smoothness score (which is
 * about comfort/safety). Idle fuel waste estimates litres burnt while stationary for a
 * vehicle trip (~0.6 L/h typical idle).
 */
const IDLE_L_PER_HOUR = 0.6;

export function ecoScore(trip: Trip): number {
  const minutes = Math.max(1, trip.durationMs / 60000);
  // Harsh accel/brake per minute (corners/impacts excluded — they're not eco signals).
  const harsh = trip.harshEvents.filter((e) => e.kind === 'accel' || e.kind === 'brake').length;
  const harshPerMin = harsh / minutes;

  // Speed variance (coefficient of variation) over the route — steady = efficient.
  const speeds = trip.route.map((p) => p.speedMps).filter((s) => s > 0.5);
  let cov = 0;
  if (speeds.length > 2) {
    const mean = speeds.reduce((a, b) => a + b, 0) / speeds.length;
    const variance = speeds.reduce((a, b) => a + (b - mean) ** 2, 0) / speeds.length;
    cov = mean > 0 ? Math.sqrt(variance) / mean : 0;
  }

  const penalty = harshPerMin * 14 + cov * 40;
  return Math.max(0, Math.min(100, Math.round(100 - penalty)));
}

/** Estimated litres of fuel wasted idling (vehicle trips only). */
export function idleFuelLitres(trip: Trip): number {
  if (trip.mode !== 'vehicle') return 0;
  const stoppedH = movingStoppedSplit(trip).stoppedMs / 3_600_000;
  return +(stoppedH * IDLE_L_PER_HOUR).toFixed(3);
}
