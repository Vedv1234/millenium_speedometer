/**
 * Dilemma-zone & stop/go advisory (round 86). On a yellow/amber, can the driver stop before the
 * stop line, or clear the intersection? If neither, they're in the "dilemma zone". Uses the
 * round-82 reaction+braking model with the round-85 friction estimate, so wet/icy roads correctly
 * enlarge the stopping distance. Pure + testable.
 */
export function stoppingDistanceM(speedMps: number, friction = 0.7, reactionSec = 1, g = 9.81): number {
  const v = Math.max(0, speedMps);
  return v * reactionSec + (v * v) / (2 * friction * g);
}

/** Distance coverable during the remaining amber (to clear the intersection). */
export function clearingDistanceM(speedMps: number, amberSec: number): number {
  return Math.max(0, speedMps) * Math.max(0, amberSec);
}

export type StopGo = 'stop' | 'go' | 'dilemma';

export interface DilemmaResult {
  canStop: boolean;
  canClear: boolean;
  advice: StopGo;
  stoppingDistance: number;
}

/**
 * `distanceToStopLineM` to the stop line; `intersectionWidthM` is the extra distance to fully
 * clear. canStop = stopping distance ≤ distance to line; canClear = can cover line+width in the
 * remaining amber. Both false ⇒ dilemma zone.
 */
export function evaluateDilemma(
  speedMps: number,
  distanceToStopLineM: number,
  friction: number,
  amberSec: number,
  intersectionWidthM = 12,
  reactionSec = 1,
): DilemmaResult {
  const stop = stoppingDistanceM(speedMps, friction, reactionSec);
  const canStop = stop <= distanceToStopLineM;
  const canClear = clearingDistanceM(speedMps, amberSec) >= distanceToStopLineM + intersectionWidthM;
  let advice: StopGo;
  if (canStop) advice = 'stop';
  else if (canClear) advice = 'go';
  else advice = 'dilemma';
  return { canStop, canClear, advice, stoppingDistance: stop };
}
