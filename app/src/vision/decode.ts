import { Box, CenterBox, toCorners } from './boxes';

/**
 * SSD box-delta decoding (round 80). The detector predicts encoded offsets
 * (tx, ty, tw, th) relative to each anchor; decoding recovers the actual box. Standard
 * SSD/TF Object Detection encoding with per-coordinate variances. Pure + testable;
 * mirrored in training/vision/detect_ops.py.
 */
export interface BoxVariances {
  center: number; // applied to tx, ty (default 0.1)
  size: number; // applied to tw, th (default 0.2)
}

export const DEFAULT_VARIANCES: BoxVariances = { center: 0.1, size: 0.2 };

/** Decode a single anchor + delta [tx,ty,tw,th] into a corner box. */
export function decodeBox(
  anchor: CenterBox,
  delta: [number, number, number, number],
  v: BoxVariances = DEFAULT_VARIANCES
): Box {
  const [tx, ty, tw, th] = delta;
  const cx = anchor.cx + tx * v.center * anchor.w;
  const cy = anchor.cy + ty * v.center * anchor.h;
  const w = anchor.w * Math.exp(tw * v.size);
  const h = anchor.h * Math.exp(th * v.size);
  return toCorners({ cx, cy, w, h });
}

/**
 * Decode a flat deltas buffer [numAnchors*4] against the anchor list.
 * Returns one corner box per anchor (same order).
 */
export function decodeAll(
  anchors: CenterBox[],
  deltas: ArrayLike<number>,
  v: BoxVariances = DEFAULT_VARIANCES
): Box[] {
  const out: Box[] = new Array(anchors.length);
  for (let i = 0; i < anchors.length; i++) {
    const b = i * 4;
    out[i] = decodeBox(anchors[i], [deltas[b], deltas[b + 1], deltas[b + 2], deltas[b + 3]], v);
  }
  return out;
}
