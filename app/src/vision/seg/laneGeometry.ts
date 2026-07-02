/**
 * Lane geometry & departure logic (round 81). Given fitted left/right lane polynomials (x=f(y),
 * normalized [0,1] coords, y measured top→bottom), compute where the lane center sits at the
 * bottom of the frame, how far the vehicle (assumed centered at x=0.5) is off-center, a
 * departure score, and the vanishing point where the two lanes meet. Pure + testable.
 */
import { evalPoly } from './laneFit';

export interface LaneOffset {
  laneCenter: number; // normalized x of lane center at the sample row
  offset: number; // signed vehicle offset from center (+ = right of center), in lane-half-widths
  laneWidth: number; // normalized lane width at the sample row
}

/**
 * Lateral offset of the vehicle from the lane center at row `y` (default the frame bottom).
 * `offset` is normalized by the lane half-width so |offset| ≈ 1 means a wheel on the line.
 */
export function laneCenterOffset(
  leftCoeffs: number[],
  rightCoeffs: number[],
  y = 1,
  vehicleX = 0.5,
): LaneOffset {
  const lx = evalPoly(leftCoeffs, y);
  const rx = evalPoly(rightCoeffs, y);
  const laneCenter = (lx + rx) / 2;
  const laneWidth = Math.abs(rx - lx);
  const half = laneWidth / 2;
  const offset = half > 1e-6 ? (vehicleX - laneCenter) / half : 0;
  return { laneCenter, offset, laneWidth };
}

/**
 * Departure score in [0,1]. 0 when centered; ramps to 1 as |offset| reaches `warnAt`
 * (fraction of the half-lane, default 0.7). Clamped.
 */
export function departureScore(offset: number, warnAt = 0.7): number {
  const a = Math.abs(offset);
  if (a <= 0) return 0;
  return Math.min(1, a / Math.max(1e-6, warnAt));
}

export type DepartureSide = 'center' | 'left' | 'right';

/** Which way the vehicle is drifting once the score crosses `threshold`. */
export function departureSide(offset: number, threshold = 0.5): DepartureSide {
  if (Math.abs(offset) < threshold) return 'center';
  return offset > 0 ? 'right' : 'left';
}

/**
 * Vanishing point: intersection of the two lane lines, approximated linearly from each line's
 * slope near the bottom. Returns the {x,y} where they'd meet, or null if near-parallel.
 */
export function vanishingPoint(leftCoeffs: number[], rightCoeffs: number[]): { x: number; y: number } | null {
  // Linearize each lane around y=1: x = a + b·y.
  const lb = slopeAt(leftCoeffs, 1);
  const rb = slopeAt(rightCoeffs, 1);
  const la = evalPoly(leftCoeffs, 1) - lb * 1;
  const ra = evalPoly(rightCoeffs, 1) - rb * 1;
  if (Math.abs(lb - rb) < 1e-9) return null; // parallel
  const y = (ra - la) / (lb - rb);
  const x = la + lb * y;
  return { x, y };
}

function slopeAt(coeffs: number[], y: number): number {
  // d/dy of c0 + c1 y + c2 y² + … = c1 + 2 c2 y + 3 c3 y² …
  let d = 0;
  let yp = 1;
  for (let i = 1; i < coeffs.length; i++) {
    d += i * coeffs[i] * yp;
    yp *= y;
  }
  return d;
}
