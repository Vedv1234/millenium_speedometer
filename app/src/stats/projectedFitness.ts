import type { TripSummary } from '../storage/trips';
import { fitnessSummary } from './loadTrend';
import { rollingDistanceM } from './timePatterns';

/**
 * Project fitness (CTL) forward if recent weekly load is maintained (feature 11).
 * Pure + testable. A simple exponential approach of CTL toward the recent daily load.
 */
export interface FitnessProjection {
  currentFitness: number;
  projectedFitness: number; // after `days`
  days: number;
  rising: boolean;
}

export function projectedFitness(trips: TripSummary[], days = 28, now = Date.now()): FitnessProjection {
  const current = fitnessSummary(trips, now).fitness;
  // Approximate recent daily training impulse from the last 7 days' distance as a proxy.
  const weekKm = rollingDistanceM(trips, 7, now) / 1000;
  const dailyLoad = (weekKm / 7) * 3; // rough impulse scaling, matches loadTrend's order of magnitude
  const k = 2 / (42 + 1); // 42-day CTL smoothing
  let ctl = current;
  for (let d = 0; d < days; d++) ctl = ctl + k * (dailyLoad - ctl);
  const projectedFitnessVal = +ctl.toFixed(1);
  return { currentFitness: +current.toFixed(1), projectedFitness: projectedFitnessVal, days, rising: projectedFitnessVal >= current };
}
