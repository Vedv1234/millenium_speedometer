/**
 * Monocular depth-map core (round 82). A DepthMap holds one depth value per pixel (row-major).
 * Single-camera models emit *relative* inverse-depth (disparity-like) maps, so this module
 * carries the helpers to turn that into a normalized / metric depth grid and to sample a region.
 * Pure + testable; mirrored in training/vision/depth_ops.py so device and trainer agree.
 */
import { Box } from '../boxes';

export interface DepthMap {
  width: number;
  height: number;
  data: Float32Array; // depth (relative units unless scaled to metres)
  metric?: boolean; // true once multiplied by a recovered scale
}

/** Min–max normalize depth values into [0,1] (relative depth visualization / comparison). */
export function normalizeMinMax(d: DepthMap): DepthMap {
  let min = Infinity;
  let max = -Infinity;
  for (let i = 0; i < d.data.length; i++) {
    const v = d.data[i];
    if (!Number.isFinite(v)) continue;
    if (v < min) min = v;
    if (v > max) max = v;
  }
  const range = max - min;
  const out = new Float32Array(d.data.length);
  for (let i = 0; i < d.data.length; i++) {
    out[i] = range > 1e-12 ? (d.data[i] - min) / range : 0;
  }
  return { width: d.width, height: d.height, data: out };
}

/** Convert a disparity / inverse-depth map to depth: depth = 1 / (disparity + eps). */
export function disparityToDepth(disp: DepthMap, eps = 1e-3): DepthMap {
  const out = new Float32Array(disp.data.length);
  for (let i = 0; i < disp.data.length; i++) out[i] = 1 / Math.max(eps, disp.data[i] + eps);
  return { width: disp.width, height: disp.height, data: out };
}

/** Multiply every depth by a recovered metric scale (marks the map as metric). */
export function applyScale(d: DepthMap, scale: number): DepthMap {
  const out = new Float32Array(d.data.length);
  for (let i = 0; i < d.data.length; i++) out[i] = d.data[i] * scale;
  return { width: d.width, height: d.height, data: out, metric: true };
}

/** Nearest-neighbour resize of a depth map (model grid → frame grid). */
export function resizeNearest(d: DepthMap, outW: number, outH: number): DepthMap {
  const out = new Float32Array(outW * outH);
  for (let y = 0; y < outH; y++) {
    const sy = Math.min(d.height - 1, Math.floor((y * d.height) / outH));
    for (let x = 0; x < outW; x++) {
      const sx = Math.min(d.width - 1, Math.floor((x * d.width) / outW));
      out[y * outW + x] = d.data[sy * d.width + sx];
    }
  }
  return { width: outW, height: outH, data: out, metric: d.metric };
}

/** Collect the depth values inside a normalized [0,1] box (for robust region stats). */
export function sampleBoxValues(d: DepthMap, box: Box): number[] {
  const x1 = Math.max(0, Math.floor(box.x1 * d.width));
  const y1 = Math.max(0, Math.floor(box.y1 * d.height));
  const x2 = Math.min(d.width, Math.ceil(box.x2 * d.width));
  const y2 = Math.min(d.height, Math.ceil(box.y2 * d.height));
  const out: number[] = [];
  for (let y = y1; y < y2; y++) {
    for (let x = x1; x < x2; x++) {
      const v = d.data[y * d.width + x];
      if (Number.isFinite(v)) out.push(v);
    }
  }
  return out;
}
