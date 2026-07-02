/**
 * Stopping- and following-distance physics (features 1, 2). Pure + testable.
 */

/**
 * Total stopping distance (m) = reaction distance + braking distance.
 *   reaction = v · t_reaction
 *   braking  = v² / (2 · μ · g)
 * μ ≈ 0.7 is a typical dry-asphalt tyre friction coefficient.
 */
export function stoppingDistanceM(speedMps: number, reactionSec = 1.0, frictionMu = 0.7): number {
  if (speedMps <= 0) return 0;
  const g = 9.81;
  const reaction = speedMps * reactionSec;
  const braking = (speedMps * speedMps) / (2 * frictionMu * g);
  return +(reaction + braking).toFixed(1);
}

/** Safe following distance (m) using the N-second rule at the current speed. */
export function safeFollowingDistanceM(speedMps: number, seconds = 2): number {
  if (speedMps <= 0) return 0;
  return +(speedMps * seconds).toFixed(1);
}
