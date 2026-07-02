import { Box, toCenter } from './boxes';
import { roiCrop } from './roiCrop';

/**
 * Sign-approach estimation (round 80). As you drive toward a sign its apparent size grows;
 * the growth rate of the box height is a monocular cue for how fast you're closing on it
 * and a rough time-to-contact (TTC). We can't recover absolute distance without camera
 * intrinsics, so this is an honest relative/heuristic signal used to decide when a detected
 * limit is "imminent" and worth acting on. Pure + testable.
 */
export interface ApproachState {
  approaching: boolean;
  growthPerSec: number; // fractional height growth rate
  proximity: number; // 0..1, larger box -> closer
  ttcSec: number | null; // crude time-to-contact, null if not approaching
}

/**
 * @param prevBox previous box for the same track (or null on first sight)
 * @param box current box
 * @param dtSec time between the two observations
 */
export function estimateApproach(prevBox: Box | null, box: Box, dtSec: number): ApproachState {
  const h = Math.max(1e-4, toCenter(box).h);
  const proximity = Math.min(1, h / 0.5); // a sign filling ~half the frame height ~= very close
  if (!prevBox || dtSec <= 0) {
    return { approaching: false, growthPerSec: 0, proximity, ttcSec: null };
  }
  const hPrev = Math.max(1e-4, toCenter(prevBox).h);
  const growthPerSec = (h - hPrev) / hPrev / dtSec;
  const approaching = growthPerSec > 0.05;
  // TTC ≈ size / rate-of-size-change (constant-closing-speed pinhole approximation).
  const ttcSec = approaching ? h / Math.max(1e-4, (h - hPrev) / dtSec) : null;
  return { approaching, growthPerSec, proximity, ttcSec };
}

export { roiCrop };
