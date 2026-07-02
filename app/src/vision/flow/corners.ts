/**
 * Corner / "good features to track" detection for visual odometry (round 83). Builds the local
 * structure tensor from Sobel gradients and scores each pixel by the Harris response or the
 * Shi–Tomasi minimum eigenvalue, then thresholds + non-max-suppresses to a sparse feature set
 * that Lucas–Kanade can track. Pure + testable.
 */
import { Gray, sobelX, sobelY } from './gradients';

/** Harris corner response: det(M) − k·trace(M)², M = [[Ix², IxIy],[IxIy, Iy²]]. */
export function harrisResponse(ix2: number, iy2: number, ixy: number, k = 0.04): number {
  const det = ix2 * iy2 - ixy * ixy;
  const trace = ix2 + iy2;
  return det - k * trace * trace;
}

/** Shi–Tomasi response: the smaller eigenvalue of the structure tensor. */
export function shiTomasiResponse(ix2: number, iy2: number, ixy: number): number {
  const t = ix2 + iy2;
  const d = ix2 * iy2 - ixy * ixy;
  const disc = Math.sqrt(Math.max(0, (t * t) / 4 - d));
  return t / 2 - disc; // λ_min
}

export interface Corner {
  x: number;
  y: number;
  score: number;
}

export interface CornerOptions {
  window?: number; // structure-tensor half-window
  threshold?: number; // min score (relative to max if <1 and 0<rel)
  nmsRadius?: number; // suppress weaker corners within this radius
  maxCorners?: number;
  useHarris?: boolean;
}

/** Detect sparse corners (Shi–Tomasi by default), threshold relative to the max, NMS, top-N. */
export function detectCorners(img: Gray, opts: CornerOptions = {}): Corner[] {
  const { width: w, height: h } = img;
  const win = opts.window ?? 1;
  const rel = opts.threshold ?? 0.1;
  const nms = opts.nmsRadius ?? 2;
  const maxCorners = opts.maxCorners ?? 100;
  const gx = sobelX(img);
  const gy = sobelY(img);
  const score = new Float32Array(w * h);
  let maxScore = 0;
  for (let y = win + 1; y < h - win - 1; y++) {
    for (let x = win + 1; x < w - win - 1; x++) {
      let ix2 = 0;
      let iy2 = 0;
      let ixy = 0;
      for (let dy = -win; dy <= win; dy++) {
        for (let dx = -win; dx <= win; dx++) {
          const i = (y + dy) * w + (x + dx);
          ix2 += gx[i] * gx[i];
          iy2 += gy[i] * gy[i];
          ixy += gx[i] * gy[i];
        }
      }
      const s = opts.useHarris ? harrisResponse(ix2, iy2, ixy) : shiTomasiResponse(ix2, iy2, ixy);
      score[y * w + x] = s;
      if (s > maxScore) maxScore = s;
    }
  }
  const thresh = rel <= 1 ? rel * maxScore : rel;
  const cands: Corner[] = [];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const s = score[y * w + x];
      if (s > thresh) cands.push({ x, y, score: s });
    }
  }
  cands.sort((a, b) => b.score - a.score);
  const kept: Corner[] = [];
  for (const c of cands) {
    if (kept.length >= maxCorners) break;
    let ok = true;
    for (const k of kept) {
      if (Math.abs(k.x - c.x) <= nms && Math.abs(k.y - c.y) <= nms) {
        ok = false;
        break;
      }
    }
    if (ok) kept.push(c);
  }
  return kept;
}
