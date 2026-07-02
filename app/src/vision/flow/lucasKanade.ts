/**
 * Lucas–Kanade sparse optical flow (round 83). For a feature point, minimize the windowed
 * brightness-constancy residual Σ(Ix·u + Iy·v + It)² → solve the 2×2 structure-tensor system.
 * Single-level (good for the small inter-frame motion of a forward camera at video rate); pair
 * with the image pyramid for larger motion. Pure + testable; mirrored in flow_ops.py.
 */
import { Gray } from './gradients';

export interface Flow {
  u: number; // horizontal displacement (px / frame)
  v: number; // vertical displacement
}

/**
 * Solve the LK normal equations [[Σix², Σixiy],[Σixiy, Σiy²]]·[u;v] = −[Σixit; Σiyit].
 * Returns null if the structure tensor is ill-conditioned (aperture problem / flat region).
 */
export function solveFlow(ix2: number, iy2: number, ixy: number, ixt: number, iyt: number, minEig = 1e-6): Flow | null {
  const det = ix2 * iy2 - ixy * ixy;
  const trace = ix2 + iy2;
  const eigMin = trace / 2 - Math.sqrt(Math.max(0, (trace * trace) / 4 - det));
  if (det <= 1e-12 || eigMin < minEig) return null;
  // v = M⁻¹ · (−b)
  const u = (-iy2 * ixt + ixy * iyt) / det;
  const v = (ixy * ixt - ix2 * iyt) / det;
  return { u, v };
}

function bilinear(img: Gray, x: number, y: number): number {
  const { width: w, height: h, data } = img;
  if (x < 0 || y < 0 || x > w - 1 || y > h - 1) return 0;
  const x0 = Math.floor(x);
  const y0 = Math.floor(y);
  const x1 = Math.min(w - 1, x0 + 1);
  const y1 = Math.min(h - 1, y0 + 1);
  const ax = x - x0;
  const ay = y - y0;
  const i00 = data[y0 * w + x0];
  const i10 = data[y0 * w + x1];
  const i01 = data[y1 * w + x0];
  const i11 = data[y1 * w + x1];
  return i00 * (1 - ax) * (1 - ay) + i10 * ax * (1 - ay) + i01 * (1 - ax) * ay + i11 * ax * ay;
}

/**
 * LK flow at (x,y) from img1→img2 over a (2·win+1)² window, iteratively refined. Returns null
 * for flat/degenerate windows. `iterations` Gauss–Newton steps handle motions up to ~1–2 px.
 */
export function lucasKanade(img1: Gray, img2: Gray, x: number, y: number, win = 3, iterations = 5): Flow | null {
  const { width: w, height: h } = img1;
  if (x < win + 1 || y < win + 1 || x > w - win - 2 || y > h - win - 2) return null;
  let u = 0;
  let v = 0;
  for (let it = 0; it < iterations; it++) {
    let ix2 = 0;
    let iy2 = 0;
    let ixy = 0;
    let ixt = 0;
    let iyt = 0;
    for (let dy = -win; dy <= win; dy++) {
      for (let dx = -win; dx <= win; dx++) {
        const px = x + dx;
        const py = y + dy;
        const ix = (bilinear(img1, px + 1, py) - bilinear(img1, px - 1, py)) / 2;
        const iy = (bilinear(img1, px, py + 1) - bilinear(img1, px, py - 1)) / 2;
        const it2 = bilinear(img2, px + u, py + v) - bilinear(img1, px, py);
        ix2 += ix * ix;
        iy2 += iy * iy;
        ixy += ix * iy;
        ixt += ix * it2;
        iyt += iy * it2;
      }
    }
    const step = solveFlow(ix2, iy2, ixy, ixt, iyt);
    if (!step) return it === 0 ? null : { u, v };
    u += step.u;
    v += step.v;
    if (Math.abs(step.u) < 1e-3 && Math.abs(step.v) < 1e-3) break;
  }
  return { u, v };
}

export interface TrackedPoint {
  x: number;
  y: number;
  flow: Flow | null;
}

/** Track a set of points img1→img2; points with degenerate flow get `flow: null`. */
export function trackPoints(img1: Gray, img2: Gray, pts: { x: number; y: number }[], win = 3): TrackedPoint[] {
  return pts.map((p) => ({ x: p.x, y: p.y, flow: lucasKanade(img1, img2, p.x, p.y, win) }));
}
