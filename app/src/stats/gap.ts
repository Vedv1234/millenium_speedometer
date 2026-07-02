/**
 * Grade-adjusted pace (feature 5): running uphill is harder than flat at the same pace, so
 * GAP converts your actual pace to the equivalent flat-ground effort. Uses a simplified
 * Strava-like quadratic adjustment of speed by grade. Pure + testable.
 */

/** Multiplier on flat-equivalent speed for a given grade (%). >1 uphill (harder). */
export function gradeFactor(gradePct: number): number {
  const g = gradePct / 100;
  // Uphill costs more (linear); both steep up and down add a quadratic penalty.
  return Math.max(0.5, 1 + 3.3 * g + 8 * g * g);
}

/** Flat-equivalent speed (m/s) for an actual speed on a given grade. */
export function gradeAdjustedSpeed(actualMps: number, gradePct: number): number {
  return Math.max(0, actualMps * gradeFactor(gradePct));
}
