/**
 * Robust flow outlier rejection (round 83). Lucas–Kanade produces some bad tracks (occlusions,
 * repetitive texture); a median-absolute-deviation gate against the dominant (median) flow keeps
 * the inliers that agree with the global ego-motion. Cheap, deterministic alternative to RANSAC.
 * Pure + testable.
 */
import { FlowVector, medianFlow } from './flowField';

/** Boolean inlier mask: true where the vector is within `madFactor` MADs of the median flow. */
export function inlierMask(vs: FlowVector[], madFactor = 2.5): boolean[] {
  if (vs.length === 0) return [];
  const m = medianFlow(vs);
  const dist = vs.map((v) => Math.hypot(v.u - m.u, v.v - m.v));
  const sorted = [...dist].sort((a, b) => a - b);
  const median = sorted[Math.floor(sorted.length / 2)];
  const absDev = dist.map((d) => Math.abs(d - median)).sort((a, b) => a - b);
  const mad = absDev[Math.floor(absDev.length / 2)] || 1e-6;
  const cutoff = median + madFactor * mad;
  return dist.map((d) => d <= cutoff);
}

/** Keep only the inlier vectors. */
export function filterInliers(vs: FlowVector[], madFactor = 2.5): FlowVector[] {
  const mask = inlierMask(vs, madFactor);
  return vs.filter((_, i) => mask[i]);
}

/** Inlier fraction (a confidence cue): #inliers / #vectors. */
export function inlierRatio(vs: FlowVector[], madFactor = 2.5): number {
  if (vs.length === 0) return 0;
  const mask = inlierMask(vs, madFactor);
  return mask.filter(Boolean).length / vs.length;
}
