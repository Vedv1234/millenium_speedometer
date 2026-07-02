/**
 * Visibility & glare cues (round 85). Fog/haze flattens contrast and lifts the dark end of the
 * histogram; strong glare saturates highlights. These give a 0..1 visibility estimate and a glare
 * flag that modulate the safe-speed advice independently of the classifier. Pure + testable.
 */
import { ImageStats } from './histogram';

/**
 * Visibility in [0,1] (1 = clear). Driven mostly by contrast (fog → low contrast); penalized by
 * heavy glare. `goodContrast` is the contrast value treated as fully clear.
 */
export function visibilityScore(stats: ImageStats, goodContrast = 55): number {
  const contrastTerm = Math.min(1, stats.contrast / goodContrast);
  const glarePenalty = Math.min(0.5, stats.glare * 2); // up to −0.5 for heavy glare
  return Math.max(0, Math.min(1, contrastTerm - glarePenalty));
}

/** Strong glare flag (e.g. low sun / oncoming headlights) from the near-white fraction. */
export function hasGlare(stats: ImageStats, threshold = 0.08): boolean {
  return stats.glare >= threshold;
}

/** Coarse fog likelihood: low contrast + raised brightness floor (washed-out look). */
export function fogLikelihood(stats: ImageStats): number {
  const lowContrast = 1 - Math.min(1, stats.contrast / 40);
  const washed = Math.min(1, Math.max(0, (stats.brightness - 90) / 120));
  return Math.min(1, 0.7 * lowContrast + 0.3 * washed);
}
