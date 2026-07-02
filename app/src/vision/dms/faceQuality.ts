/**
 * Face-quality gate (round 84). Don't act on bad detections: require the face to be present, big
 * enough (driver close enough that landmarks are reliable), and reasonably centered. Returns a
 * 0..1 quality score plus booleans the monitor uses to suppress alerts. Pure + testable.
 */
import { FaceLandmarks, centroid, interocularDistance } from './landmarks';

export interface FaceQuality {
  present: boolean;
  sizeOk: boolean;
  centered: boolean;
  score: number;
}

/**
 * `minIodFrac` is the minimum interocular distance as a fraction of frame width (face too small ⇒
 * unreliable). Centering is how close the face centroid is to the frame center.
 */
export function faceQuality(f: FaceLandmarks | null, frameW: number, frameH: number, minIodFrac = 0.08): FaceQuality {
  if (!f) return { present: false, sizeOk: false, centered: false, score: 0 };
  const iod = interocularDistance(f);
  const sizeFrac = frameW > 0 ? iod / frameW : 0;
  const sizeOk = sizeFrac >= minIodFrac;

  const all = [...f.leftEye, ...f.rightEye, ...f.mouth, f.noseTip];
  const c = centroid(all);
  const dx = frameW > 0 ? Math.abs(c.x - frameW / 2) / (frameW / 2) : 1;
  const dy = frameH > 0 ? Math.abs(c.y - frameH / 2) / (frameH / 2) : 1;
  const centerErr = Math.max(dx, dy);
  const centered = centerErr <= 0.6;

  const sizeScore = Math.min(1, sizeFrac / (minIodFrac * 2));
  const centerScore = 1 - Math.min(1, centerErr);
  return { present: true, sizeOk, centered, score: sizeScore * centerScore };
}
