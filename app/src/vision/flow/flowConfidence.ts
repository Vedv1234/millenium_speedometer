/**
 * Visual-odometry confidence (round 83). Combines how many features were tracked and what
 * fraction agreed with the dominant motion into a single 0..1 weight, used to decide how much
 * to trust the camera speed vs GPS/IMU in the fusion layer. Pure + testable.
 */

/**
 * Confidence in [0,1]: ramps up with tracked-feature count (saturating at `targetFeatures`) and
 * scales by the inlier ratio. Few features or low agreement → low confidence.
 */
export function flowConfidence(featureCount: number, inlierRatio: number, targetFeatures = 30): number {
  const countTerm = Math.min(1, Math.max(0, featureCount) / Math.max(1, targetFeatures));
  const inlierTerm = Math.min(1, Math.max(0, inlierRatio));
  return countTerm * inlierTerm;
}
