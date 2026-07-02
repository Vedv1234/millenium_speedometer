/**
 * Lead-vehicle distance from depth (round 82). Takes a vehicle bounding box (from the round-80
 * detector / tracker, or the round-81 vehicle class) and the depth map, and returns a robust
 * distance estimate. The box edges bleed into the background, so we sample the *nearer* part of
 * the box (a low percentile of depth) and trim outliers. Pure + testable.
 */
import { Box } from '../boxes';
import { DepthMap, sampleBoxValues } from './depthMap';
import { percentile, validFraction } from './depthStats';

export interface LeadDistance {
  depth: number; // metres if the map is metric, else relative units
  coverage: number; // fraction of valid samples in the box (confidence)
  samples: number;
}

/**
 * Robust depth for the lead vehicle: the `nearPct` percentile of the box's depth values (the
 * closest surface, ignoring the road seen under/around it). Returns null if the box is empty.
 */
export function leadVehicleDepth(d: DepthMap, box: Box, nearPct = 0.2): LeadDistance | null {
  const vals = sampleBoxValues(d, box);
  if (vals.length === 0) return null;
  return {
    depth: percentile(vals, nearPct),
    coverage: validFraction(vals, 0, Infinity),
    samples: vals.length,
  };
}

/** Metric lead-vehicle distance: robust box depth × recovered scale (skip if not metric/scaled). */
export function leadVehicleDistanceM(d: DepthMap, box: Box, scale: number, nearPct = 0.2): number | null {
  const lead = leadVehicleDepth(d, box, nearPct);
  if (!lead) return null;
  const base = d.metric ? lead.depth : lead.depth * scale;
  return base > 0 ? base : null;
}
