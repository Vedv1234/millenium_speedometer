import { Trip } from '../types';

/**
 * Composite trip difficulty score 0–100 (feature 9): combines distance, climbing, and
 * speed/effort into one number so trips can be ranked by how demanding they were. Pure +
 * testable; weights are heuristic and documented.
 */
export function difficultyScore(trip: Trip): number {
  const km = trip.distanceM / 1000;
  const climb = trip.elevationGainM;
  const avgKmh = trip.avgSpeedMps * 3.6;

  // Each component saturates so no single factor dominates.
  const distComp = Math.min(40, km * 1.2); // ~33 km -> 40
  const climbComp = Math.min(40, climb / 25); // 1000 m -> 40
  const speedComp = Math.min(20, avgKmh / 5); // 100 km/h -> 20
  return Math.round(distComp + climbComp + speedComp);
}
