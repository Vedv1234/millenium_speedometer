/**
 * Condition-aware safe-speed advice (round 85). Combines the scene classes + visibility into a
 * recommended speed factor (fraction of the posted limit) and a following-time, the actionable
 * output of the whole scene stack. Pure + testable; ties together round 79 (posted limit), round
 * 82 (following distance), and round 85 (friction/visibility).
 */
import { SceneClasses, estimateFriction, followingMultiplier } from './friction';

export interface SpeedAdvice {
  speedFactor: number; // recommend ≤ factor × posted limit (0..1)
  recommendedSpeedKmh: number | null;
  followingSeconds: number; // recommended gap
  reasons: string[];
}

/**
 * `postedLimitKmh` optional (from round-79 sign recognition); `visibility` 0..1 from the
 * visibility module. Speed factor is driven by the lower of friction-based and visibility-based
 * caps; following time scales with friction.
 */
export function safeSpeedAdvice(scene: SceneClasses, visibility: number, postedLimitKmh: number | null = null): SpeedAdvice {
  const mu = estimateFriction(scene);
  const reasons: string[] = [];

  // Friction cap: dry→1.0, scaling down with grip.
  const frictionFactor = Math.max(0.5, Math.min(1, mu / 0.8));
  if (frictionFactor < 1) reasons.push(`${scene.roadSurface} road`);

  // Visibility cap: clear→1.0, heavy fog/night→down to 0.6.
  const visFactor = Math.max(0.6, Math.min(1, 0.6 + 0.4 * visibility));
  if (visFactor < 1) reasons.push('reduced visibility');

  const speedFactor = Math.min(frictionFactor, visFactor);
  const followingSeconds = 2 * followingMultiplier(scene);

  return {
    speedFactor,
    recommendedSpeedKmh: postedLimitKmh != null ? Math.round(postedLimitKmh * speedFactor) : null,
    followingSeconds,
    reasons,
  };
}
