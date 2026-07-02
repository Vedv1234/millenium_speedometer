/**
 * Virtual pacer (feature 7): given a target average speed, how far ahead/behind a "ghost"
 * runner moving at that pace are you? Positive = ahead. Pure + testable.
 */
export interface PacerStatus {
  aheadM: number; // signed distance vs the ghost (m)
  aheadSec: number; // signed time vs the ghost (s)
}

export function pacerStatus(distanceM: number, elapsedMs: number, targetSpeedMps: number): PacerStatus {
  if (targetSpeedMps <= 0) return { aheadM: 0, aheadSec: 0 };
  const elapsedS = elapsedMs / 1000;
  const ghostDistance = targetSpeedMps * elapsedS;
  const aheadM = distanceM - ghostDistance;
  // Time difference: when would the ghost reach your current distance?
  const ghostTimeToHere = distanceM / targetSpeedMps;
  const aheadSec = ghostTimeToHere - elapsedS;
  return { aheadM, aheadSec };
}
