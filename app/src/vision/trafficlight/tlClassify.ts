/**
 * Model-free traffic-light state classifier (round 86) — the always-available fallback (mirrors
 * round-77/85 heuristics). Combines the lit-third position with the region's dominant hue and
 * cross-checks them (top↔red, mid↔amber, bottom↔green) for confidence. Pure + testable.
 */
import { TLState } from './tlConfig';
import { dominantSignalColor } from './hsvColor';
import { analyzeThirds, litThird } from './bulbLocate';

export interface TrafficLightObservation {
  state: TLState;
  confidence: number;
  byColor: TLState; // from hue alone
  byPosition: TLState; // from lit-third position alone
}

const POSITION_STATE: TLState[] = ['red', 'amber', 'green'];

export function classifyTrafficLight(rgb: Uint8Array, width: number, height: number): TrafficLightObservation {
  const thirds = analyzeThirds(rgb, width, height);
  const lit = litThird(thirds);
  const overall = dominantSignalColor(rgb);

  const byColor: TLState = overall.color === 'none' ? 'off' : (overall.color as TLState);
  const byPosition: TLState = lit >= 0 ? POSITION_STATE[lit] : 'off';

  // Nothing lit anywhere → off.
  if (lit < 0 && byColor === 'off') {
    return { state: 'off', confidence: 0.7, byColor, byPosition };
  }
  // Agreement between hue and bulb position → high confidence.
  if (byColor !== 'off' && byColor === byPosition) {
    return { state: byColor, confidence: Math.min(0.97, 0.6 + 0.4 * overall.fraction), byColor, byPosition };
  }
  // Disagreement → trust colour (hue is the more direct cue) at reduced confidence.
  const state = byColor !== 'off' ? byColor : byPosition;
  return { state, confidence: 0.5, byColor, byPosition };
}
