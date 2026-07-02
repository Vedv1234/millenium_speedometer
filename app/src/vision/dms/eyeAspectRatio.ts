/**
 * Eye Aspect Ratio (round 84) — Soukupová & Čech's blink/closure measure. For a 6-point eye
 * [p1..p6], EAR = (|p2−p6| + |p3−p5|) / (2·|p1−p4|): ~0.3 when open, →0 when closed. Pure + testable.
 */
import { Point, dist, FaceLandmarks } from './landmarks';

export function eyeAspectRatio(eye: Point[]): number {
  if (eye.length < 6) return 0;
  const [p1, p2, p3, p4, p5, p6] = eye;
  const horiz = dist(p1, p4);
  if (horiz < 1e-9) return 0;
  return (dist(p2, p6) + dist(p3, p5)) / (2 * horiz);
}

/** Mean EAR across both eyes (the per-frame closure signal). */
export function avgEAR(f: FaceLandmarks): number {
  return (eyeAspectRatio(f.leftEye) + eyeAspectRatio(f.rightEye)) / 2;
}
