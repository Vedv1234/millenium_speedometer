/**
 * Face-landmark primitives for the driver-monitoring system (round 84). A compact landmark set
 * (both eyes as 6 points each in the standard EAR order, an 8-point mouth, nose tip, optional
 * irises) is enough for blink/PERCLOS/yawn/head-pose/gaze. All measures normalize by the
 * interocular distance so they're scale-invariant to how close the driver sits. Pure + testable;
 * mirrored in training/vision/dms_ops.py.
 */
export interface Point {
  x: number;
  y: number;
}

export interface FaceLandmarks {
  leftEye: Point[]; // 6 pts: [outer, top-outer, top-inner, inner, bottom-inner, bottom-outer]
  rightEye: Point[]; // 6 pts, same order
  mouth: Point[]; // 8 pts: [left, top-l, top, top-r, right, bot-r, bot, bot-l] (outer lip)
  noseTip: Point;
  leftIris?: Point;
  rightIris?: Point;
}

export function dist(a: Point, b: Point): number {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export function centroid(pts: Point[]): Point {
  if (pts.length === 0) return { x: 0, y: 0 };
  let sx = 0;
  let sy = 0;
  for (const p of pts) {
    sx += p.x;
    sy += p.y;
  }
  return { x: sx / pts.length, y: sy / pts.length };
}

/** Distance between the two eye centroids — the canonical normalizer for facial metrics. */
export function interocularDistance(f: FaceLandmarks): number {
  return dist(centroid(f.leftEye), centroid(f.rightEye));
}
