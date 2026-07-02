import { Trip } from '../types';

/**
 * Compliance, eco-saving and goal-projection helpers (features 10, 11, 12). Pure + testable.
 */

/** Percentage of moving time spent at or under a speed limit (m/s). 100 if no limit. */
export function speedLimitCompliancePct(trip: Trip, limitMps: number): number {
  if (limitMps <= 0) return 100;
  let underMs = 0;
  let movingMs = 0;
  for (let i = 1; i < trip.route.length; i++) {
    const dt = trip.route[i].t - trip.route[i - 1].t;
    if (dt <= 0) continue;
    const v = (trip.route[i].speedMps + trip.route[i - 1].speedMps) / 2;
    if (v < 0.8) continue;
    movingMs += dt;
    if (v <= limitMps) underMs += dt;
  }
  return movingMs > 0 ? Math.round((underMs / movingMs) * 100) : 100;
}

/** Grams of CO₂ avoided by not driving this distance (walk/run/bike only; ~120 g/km). */
export function co2SavedGrams(trip: Trip): number {
  if (trip.mode === 'vehicle' || trip.mode === 'still') return 0;
  return Math.round((trip.distanceM / 1000) * 120);
}

export interface GoalProjection {
  projectedM: number;
  onTrack: boolean;
}

/**
 * Project end-of-period distance from progress so far. `elapsedFraction` is how much of the
 * period has passed (0..1). onTrack if the projection meets the goal.
 */
export function projectGoal(currentM: number, goalM: number, elapsedFraction: number): GoalProjection {
  if (elapsedFraction <= 0) return { projectedM: currentM, onTrack: currentM >= goalM };
  const projectedM = Math.round(currentM / elapsedFraction);
  return { projectedM, onTrack: projectedM >= goalM };
}
