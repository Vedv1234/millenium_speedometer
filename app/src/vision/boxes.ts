/**
 * Bounding-box geometry for the sign detector (round 80). Boxes are normalized to [0,1]
 * in corner form {x1,y1,x2,y2} with (0,0) at top-left. Pure + testable — the foundation
 * for anchor decoding, NMS, and tracking. Mirrored in training/vision/detect_ops.py.
 */
export interface Box {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export interface CenterBox {
  cx: number;
  cy: number;
  w: number;
  h: number;
}

export function area(b: Box): number {
  return Math.max(0, b.x2 - b.x1) * Math.max(0, b.y2 - b.y1);
}

export function intersection(a: Box, b: Box): number {
  const x1 = Math.max(a.x1, b.x1);
  const y1 = Math.max(a.y1, b.y1);
  const x2 = Math.min(a.x2, b.x2);
  const y2 = Math.min(a.y2, b.y2);
  return Math.max(0, x2 - x1) * Math.max(0, y2 - y1);
}

export function iou(a: Box, b: Box): number {
  const inter = intersection(a, b);
  const union = area(a) + area(b) - inter;
  return union > 0 ? inter / union : 0;
}

export function toCorners(c: CenterBox): Box {
  return { x1: c.cx - c.w / 2, y1: c.cy - c.h / 2, x2: c.cx + c.w / 2, y2: c.cy + c.h / 2 };
}

export function toCenter(b: Box): CenterBox {
  return { cx: (b.x1 + b.x2) / 2, cy: (b.y1 + b.y2) / 2, w: b.x2 - b.x1, h: b.y2 - b.y1 };
}

export function clip01(b: Box): Box {
  return {
    x1: Math.min(1, Math.max(0, b.x1)),
    y1: Math.min(1, Math.max(0, b.y1)),
    x2: Math.min(1, Math.max(0, b.x2)),
    y2: Math.min(1, Math.max(0, b.y2)),
  };
}

/** Scale a normalized box to pixel coordinates of a frame. */
export function toPixels(b: Box, width: number, height: number): Box {
  return { x1: b.x1 * width, y1: b.y1 * height, x2: b.x2 * width, y2: b.y2 * height };
}

/** Linear EMA blend between two boxes (for track smoothing). alpha=1 -> fully `next`. */
export function blendBox(prev: Box, next: Box, alpha: number): Box {
  const a = Math.min(1, Math.max(0, alpha));
  return {
    x1: prev.x1 + a * (next.x1 - prev.x1),
    y1: prev.y1 + a * (next.y1 - prev.y1),
    x2: prev.x2 + a * (next.x2 - prev.x2),
    y2: prev.y2 + a * (next.y2 - prev.y2),
  };
}
