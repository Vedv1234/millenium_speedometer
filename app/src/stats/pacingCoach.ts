/**
 * Live pacing coach + negative-split target (features 4, 5). Pure + testable.
 */
export type PaceStatus = 'ahead' | 'onpace' | 'behind';
export interface PacingAdvice {
  status: PaceStatus;
  deltaSec: number; // + = ahead of schedule, - = behind
  message: string;
}

/**
 * Compare progress against an even-paced schedule for a target distance/time.
 * deltaSec = (time you *should* have used to reach this distance) - (time used).
 */
export function pacingAdvice(distanceM: number, elapsedSec: number, targetDistanceM: number, targetSec: number): PacingAdvice {
  if (targetDistanceM <= 0 || targetSec <= 0 || distanceM <= 0) {
    return { status: 'onpace', deltaSec: 0, message: 'Start moving to get pacing.' };
  }
  const scheduleSec = (distanceM / targetDistanceM) * targetSec;
  const deltaSec = Math.round(scheduleSec - elapsedSec);
  const tol = Math.max(5, targetSec * 0.01);
  let status: PaceStatus = 'onpace';
  if (deltaSec > tol) status = 'ahead';
  else if (deltaSec < -tol) status = 'behind';
  const absMin = Math.floor(Math.abs(deltaSec) / 60);
  const absSec = Math.abs(deltaSec) % 60;
  const amt = `${absMin}:${String(absSec).padStart(2, '0')}`;
  const message =
    status === 'ahead' ? `${amt} ahead of target` : status === 'behind' ? `${amt} behind — pick it up` : 'right on target';
  return { status, deltaSec, message };
}

/**
 * Pace (m/s) you'd need to sustain in the second half to hit an overall target average,
 * given the first-half average you actually ran (feature 5). Returns 0 if unreachable.
 */
export function secondHalfTargetMps(firstHalfAvgMps: number, overallTargetMps: number): number {
  // For equal halves by distance: 2/target = 1/first + 1/second  → second = 1/(2/target - 1/first)
  if (overallTargetMps <= 0 || firstHalfAvgMps <= 0) return 0;
  const denom = 2 / overallTargetMps - 1 / firstHalfAvgMps;
  if (denom <= 0) return 0; // impossible — first half too slow
  return +(1 / denom).toFixed(2);
}
