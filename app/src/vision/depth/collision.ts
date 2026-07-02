/**
 * Forward-collision & following-distance logic (round 82). Pure physics/kinematics over the
 * lead-vehicle distance + own speed: time-to-collision, following time (the "2-second rule"),
 * reaction+braking distance, and a tiered safe/close/danger verdict. No model needed — this is
 * the honest, always-available safety layer that depth feeds; mirrors the project's pattern of
 * pairing every ML output with a classical baseline. Pure + testable.
 */
export type FollowTier = 'unknown' | 'safe' | 'close' | 'danger';

/**
 * Time-to-collision (s) = distance / closing speed. `closingMps` > 0 means the gap is shrinking;
 * returns null when not closing (TTC undefined / infinite).
 */
export function timeToCollision(distanceM: number, closingMps: number): number | null {
  if (closingMps <= 0 || distanceM < 0) return null;
  return distanceM / closingMps;
}

/** Following time in seconds = gap / own speed. Infinity when stopped. */
export function followingSeconds(distanceM: number, speedMps: number): number {
  if (speedMps <= 1e-3) return Infinity;
  return distanceM / speedMps;
}

/** Recommended minimum gap (m) for a target following time (default the 2-second rule). */
export function safeGapM(speedMps: number, seconds = 2): number {
  return Math.max(0, speedMps) * seconds;
}

/**
 * Reaction + braking distance (m): v·t_react + v²/(2·μ·g). μ≈0.7 dry asphalt; reaction ≈ 1 s.
 */
export function brakingDistanceM(speedMps: number, friction = 0.7, reactionSec = 1, g = 9.81): number {
  const v = Math.max(0, speedMps);
  return v * reactionSec + (v * v) / (2 * friction * g);
}

export interface FollowingVerdict {
  seconds: number;
  tier: FollowTier;
  safeGap: number;
  brakingDistance: number;
}

/**
 * Tiered following-distance verdict. `dangerSec`/`closeSec` are the 2-second-rule thresholds;
 * a gap below the physical braking distance is always `danger` regardless of timing.
 */
export function evaluateFollowing(
  distanceM: number | null,
  speedMps: number,
  opts: { dangerSec?: number; closeSec?: number; friction?: number; reactionSec?: number } = {},
): FollowingVerdict {
  const dangerSec = opts.dangerSec ?? 1;
  const closeSec = opts.closeSec ?? 2;
  const braking = brakingDistanceM(speedMps, opts.friction, opts.reactionSec);
  const safe = safeGapM(speedMps, closeSec);
  if (distanceM == null || !Number.isFinite(distanceM)) {
    return { seconds: Infinity, tier: 'unknown', safeGap: safe, brakingDistance: braking };
  }
  const seconds = followingSeconds(distanceM, speedMps);
  let tier: FollowTier;
  if (speedMps <= 0.5) tier = 'safe'; // essentially stopped
  else if (distanceM < braking || seconds < dangerSec) tier = 'danger';
  else if (seconds < closeSec) tier = 'close';
  else tier = 'safe';
  return { seconds, tier, safeGap: safe, brakingDistance: braking };
}
