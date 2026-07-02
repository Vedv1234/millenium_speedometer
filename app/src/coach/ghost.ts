/**
 * "Ghost" racing against a constant target pace (feature 5). Pure + testable.
 * Compares your covered distance to where a steady ghost would be at the same elapsed time.
 */
export interface GhostGap {
  ghostDistanceM: number;
  gapM: number; // + = you're ahead of the ghost
  gapSec: number; // time gap (+ = ahead)
  ahead: boolean;
}

export function ghostGap(distanceM: number, elapsedSec: number, ghostMps: number): GhostGap {
  if (ghostMps <= 0) return { ghostDistanceM: 0, gapM: 0, gapSec: 0, ahead: true };
  const ghostDistanceM = ghostMps * elapsedSec;
  const gapM = distanceM - ghostDistanceM;
  const gapSec = Math.round(gapM / ghostMps);
  return { ghostDistanceM: Math.round(ghostDistanceM), gapM: Math.round(gapM), gapSec, ahead: gapM >= 0 };
}
