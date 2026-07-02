/**
 * Red-light-running warning (round 86). When the signal is red (or amber the driver can't clear)
 * and the vehicle can't stop in the remaining distance at its current speed/grip, raise a warning
 * with the predicted overshoot. Pure + testable; consumes the dilemma-zone stopping model.
 */
import { TLState } from './tlConfig';
import { stoppingDistanceM } from './dilemmaZone';

export interface RedLightRisk {
  warn: boolean;
  overshootM: number; // how far past the stop line at current decel (0 if can stop)
  closing: boolean;
}

/**
 * `state` current signal, `distanceM` to stop line, `speedMps` own speed, `friction` from scene.
 * Warns when red/amber and the stopping distance exceeds the remaining gap.
 */
export function redLightRisk(state: TLState, distanceM: number, speedMps: number, friction = 0.7): RedLightRisk {
  const closing = speedMps > 0.5;
  if ((state !== 'red' && state !== 'amber') || !closing || distanceM < 0) {
    return { warn: false, overshootM: 0, closing };
  }
  const stop = stoppingDistanceM(speedMps, friction);
  const overshoot = Math.max(0, stop - distanceM);
  return { warn: overshoot > 0, overshootM: overshoot, closing };
}
