/**
 * Gaze estimate from iris position (round 84). The iris offset from the eye center, normalized by
 * eye width, gives a coarse horizontal/vertical gaze direction without intrinsics; combined with
 * head yaw it flags "looking away from the road". Pure + testable. Falls back to head pose when
 * irises aren't available.
 */
import { FaceLandmarks, Point, centroid, dist } from './landmarks';
import { HeadPose } from './headPose';

export interface Gaze {
  x: number; // normalized horizontal: -1 (driver's right) .. +1 (left); 0 = center
  y: number; // normalized vertical: -1 up .. +1 down
  fromIris: boolean;
}

function eyeGaze(eye: Point[], iris: Point): { x: number; y: number } {
  const c = centroid(eye);
  const width = dist(eye[0], eye[3]) || 1e-6;
  return { x: (iris.x - c.x) / (width / 2), y: (iris.y - c.y) / (width / 2) };
}

/** Mean iris-based gaze if irises exist; otherwise derive a coarse gaze from head pose. */
export function estimateGaze(f: FaceLandmarks, pose: HeadPose): Gaze {
  if (f.leftIris && f.rightIris) {
    const l = eyeGaze(f.leftEye, f.leftIris);
    const r = eyeGaze(f.rightEye, f.rightIris);
    return { x: (l.x + r.x) / 2, y: (l.y + r.y) / 2, fromIris: true };
  }
  return { x: Math.max(-1, Math.min(1, pose.yaw / 45)), y: Math.max(-1, Math.min(1, pose.pitch / 45)), fromIris: false };
}

/** True when gaze magnitude exceeds the on-road cone (default ~0.5 normalized). */
export function isLookingAway(gaze: Gaze, threshold = 0.5): boolean {
  return Math.abs(gaze.x) > threshold || Math.abs(gaze.y) > threshold;
}
