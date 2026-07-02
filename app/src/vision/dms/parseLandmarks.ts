/**
 * Assemble a FaceLandmarks struct from the model's flat [x0,y0,x1,y1,...] output (round 84),
 * using the index layout from the shared meta. Pure (json-backed only) → safe for jest, and used
 * by the native faceModel wrapper so device and trainer index landmarks identically.
 */
import { FaceLandmarks, Point } from './landmarks';
import { DMS_INDICES } from './dmsConfig';

/** xy is the normalized [x,y,...] array; coords are scaled to frame pixels if w/h given. */
export function landmarksFromFlat(xy: ArrayLike<number>, frameW = 1, frameH = 1): FaceLandmarks {
  const pt = (i: number): Point => ({ x: xy[i * 2] * frameW, y: xy[i * 2 + 1] * frameH });
  return {
    leftEye: DMS_INDICES.leftEye.map(pt),
    rightEye: DMS_INDICES.rightEye.map(pt),
    mouth: DMS_INDICES.mouth.map(pt),
    noseTip: pt(DMS_INDICES.noseTip),
  };
}
