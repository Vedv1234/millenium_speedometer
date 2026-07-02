/**
 * Focus of expansion (FoE) and flow divergence (round 83). When moving forward, optical-flow
 * vectors radiate from a single point (the FoE = heading direction); finding it via least-squares
 * line intersection, and measuring how fast flow grows with distance from it (divergence), yields
 * a time-to-contact independent of the depth model. Pure + testable.
 */
import { FlowVector } from './flowField';

/**
 * Least-squares focus of expansion: each flow vector defines a line through (x,y) with direction
 * (u,v); the normal form is (−v)(X−x) + (u)(Y−y) = 0. Solve the stacked system for (X,Y).
 * Returns null when vectors are near-parallel (no reliable intersection).
 */
export function focusOfExpansion(vs: FlowVector[]): { x: number; y: number } | null {
  let a11 = 0;
  let a12 = 0;
  let a22 = 0;
  let b1 = 0;
  let b2 = 0;
  let used = 0;
  for (const f of vs) {
    const mag = Math.hypot(f.u, f.v);
    if (mag < 1e-6) continue;
    const nx = -f.v / mag; // line normal
    const ny = f.u / mag;
    const c = nx * f.x + ny * f.y; // nx·X + ny·Y = c
    a11 += nx * nx;
    a12 += nx * ny;
    a22 += ny * ny;
    b1 += nx * c;
    b2 += ny * c;
    used++;
  }
  if (used < 2) return null;
  const det = a11 * a22 - a12 * a12;
  if (Math.abs(det) < 1e-9) return null;
  return {
    x: (a22 * b1 - a12 * b2) / det,
    y: (a11 * b2 - a12 * b1) / det,
  };
}

/**
 * Flow divergence about the FoE: slope of (radial flow speed) vs (distance from FoE), via simple
 * linear regression through the origin. Forward motion → positive divergence.
 */
export function flowDivergence(vs: FlowVector[], foe: { x: number; y: number }): number {
  let num = 0;
  let den = 0;
  for (const f of vs) {
    const rx = f.x - foe.x;
    const ry = f.y - foe.y;
    const r = Math.hypot(rx, ry);
    if (r < 1e-6) continue;
    const radial = (f.u * rx + f.v * ry) / r; // outward flow component
    num += r * radial;
    den += r * r;
  }
  return den > 1e-9 ? num / den : 0;
}

/** Time-to-contact in frames = 1 / divergence (null if not expanding). */
export function timeToContactFrames(divergence: number): number | null {
  if (divergence <= 1e-6) return null;
  return 1 / divergence;
}
