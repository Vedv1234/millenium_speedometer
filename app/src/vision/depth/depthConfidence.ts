/**
 * Depth confidence & edge cues (round 82). A validity mask flags pixels with usable depth; the
 * Sobel depth-gradient magnitude highlights obstacle boundaries (big depth discontinuities), and
 * an edge mask thresholds it. These keep the collision logic from acting on garbage regions and
 * give the overlay something to draw. Pure + testable.
 */
import { DepthMap } from './depthMap';

/** 0/1 mask of pixels whose depth is finite and within [min,max]. */
export function validityMask(d: DepthMap, min = 0, max = Infinity): Uint8Array {
  const out = new Uint8Array(d.data.length);
  for (let i = 0; i < d.data.length; i++) {
    const v = d.data[i];
    out[i] = Number.isFinite(v) && v >= min && v <= max ? 1 : 0;
  }
  return out;
}

/** Sobel gradient magnitude of the depth map (obstacle/edge strength), same size, edges=0. */
export function depthGradient(d: DepthMap): Float32Array {
  const { width: w, height: h, data } = d;
  const out = new Float32Array(w * h);
  const at = (x: number, y: number) => data[y * w + x];
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const gx =
        -at(x - 1, y - 1) - 2 * at(x - 1, y) - at(x - 1, y + 1) +
        at(x + 1, y - 1) + 2 * at(x + 1, y) + at(x + 1, y + 1);
      const gy =
        -at(x - 1, y - 1) - 2 * at(x, y - 1) - at(x + 1, y - 1) +
        at(x - 1, y + 1) + 2 * at(x, y + 1) + at(x + 1, y + 1);
      out[y * w + x] = Math.hypot(gx, gy);
    }
  }
  return out;
}

/** Threshold the depth gradient into a 0/1 obstacle-boundary mask. */
export function edgeMask(d: DepthMap, threshold: number): Uint8Array {
  const grad = depthGradient(d);
  const out = new Uint8Array(grad.length);
  for (let i = 0; i < grad.length; i++) out[i] = grad[i] >= threshold ? 1 : 0;
  return out;
}

/** Mean gradient magnitude — low values mean flat/low-texture depth (less trustworthy). */
export function meanGradient(d: DepthMap): number {
  const grad = depthGradient(d);
  let s = 0;
  for (let i = 0; i < grad.length; i++) s += grad[i];
  return grad.length > 0 ? s / grad.length : 0;
}
