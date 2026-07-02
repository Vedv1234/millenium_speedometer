/**
 * Free-space-ahead from a metric depth map (round 82). Scans a central column band and reports
 * the nearest obstacle distance / free distance straight ahead — a detector-free fallback that
 * complements the box-based lead-vehicle distance (catches debris, pedestrians, anything the
 * detector misses). Pure + testable. Works on metric depth (smaller = closer).
 */
import { DepthMap } from './depthMap';

/** Nearest (minimum) finite depth within an optional center band, or Infinity if none valid. */
export function nearestObstacleDepth(d: DepthMap, centerFrac = 0.5, halfWidthFrac = 0.12): number {
  const x0 = Math.max(0, Math.floor((centerFrac - halfWidthFrac) * d.width));
  const x1 = Math.min(d.width, Math.ceil((centerFrac + halfWidthFrac) * d.width));
  let min = Infinity;
  // Only the lower half of the frame is "road ahead"; ignore sky/horizon rows.
  const yStart = Math.floor(d.height * 0.4);
  for (let y = yStart; y < d.height; y++) {
    for (let x = x0; x < x1; x++) {
      const v = d.data[y * d.width + x];
      if (Number.isFinite(v) && v > 0 && v < min) min = v;
    }
  }
  return min;
}

/**
 * Free distance straight ahead in metres: scan the center band from the bottom upward and stop
 * at the first row whose minimum depth is closer than `maxRangeM` (an obstacle). Returns that
 * obstacle distance, or `maxRangeM` if the lane is clear to the horizon.
 */
export function freeSpaceAheadM(d: DepthMap, maxRangeM = 100, centerFrac = 0.5, halfWidthFrac = 0.08): number {
  const near = nearestObstacleDepth(d, centerFrac, halfWidthFrac);
  if (!Number.isFinite(near)) return maxRangeM;
  return Math.min(maxRangeM, near);
}
