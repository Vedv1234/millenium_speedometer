/**
 * Geometric head-pose estimate (round 84). A lightweight, intrinsics-free approximation of head
 * yaw / pitch / roll from landmark geometry — enough to flag "eyes off the road". Roll is the
 * eye-line tilt; yaw from the horizontal asymmetry of the nose between the eyes; pitch from the
 * nose's vertical position between the eye line and the mouth. Degrees. Pure + testable. (A full
 * solvePnP lives in the trainer; this is the fast on-device proxy.)
 */
import { FaceLandmarks, Point, centroid, dist } from './landmarks';

export interface HeadPose {
  yaw: number; // + = turned to the driver's left (image right)
  pitch: number; // + = looking down
  roll: number; // + = head tilted clockwise in image
}

export function headPose(f: FaceLandmarks): HeadPose {
  const le = centroid(f.leftEye);
  const re = centroid(f.rightEye);
  const eyeMid: Point = { x: (le.x + re.x) / 2, y: (le.y + re.y) / 2 };
  const mouthMid = centroid(f.mouth);
  const nose = f.noseTip;

  // Roll: tilt of the inter-eye line.
  const roll = (Math.atan2(re.y - le.y, re.x - le.x) * 180) / Math.PI;

  // Yaw: how far the nose sits from the eye midpoint, normalized by half the eye separation.
  const eyeSep = dist(le, re) || 1e-6;
  const yawNorm = (nose.x - eyeMid.x) / (eyeSep / 2);
  const yaw = Math.max(-90, Math.min(90, yawNorm * 45));

  // Pitch: nose vertical position between eye line (0) and mouth (1); 0.5 is neutral.
  const span = mouthMid.y - eyeMid.y || 1e-6;
  const pitchFrac = (nose.y - eyeMid.y) / span;
  const pitch = Math.max(-90, Math.min(90, (pitchFrac - 0.5) * 90));

  return { yaw, pitch, roll };
}
