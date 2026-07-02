import { Box, clip01 } from './boxes';

/**
 * Detection → classifier ROI crop (round 80). The detector localizes a sign in the wide
 * frame; we then crop that region (with margin) and hand it to the round-79 classifier for
 * fine-grained speed-limit reading. This computes the integer pixel crop rectangle in the
 * original frame, padded and clamped to bounds. Pure + testable.
 */
export interface CropRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * @param box normalized detection box in the original frame
 * @param width original frame width (px)
 * @param height original frame height (px)
 * @param marginFrac extra context around the box, as a fraction of its size
 */
export function roiCrop(box: Box, width: number, height: number, marginFrac = 0.15): CropRect {
  const b = clip01(box);
  const bw = b.x2 - b.x1;
  const bh = b.y2 - b.y1;
  const mx = bw * marginFrac;
  const my = bh * marginFrac;
  const x1 = Math.max(0, b.x1 - mx);
  const y1 = Math.max(0, b.y1 - my);
  const x2 = Math.min(1, b.x2 + mx);
  const y2 = Math.min(1, b.y2 + my);
  const x = Math.round(x1 * width);
  const y = Math.round(y1 * height);
  return {
    x,
    y,
    w: Math.max(1, Math.round(x2 * width) - x),
    h: Math.max(1, Math.round(y2 * height) - y),
  };
}

/**
 * Extract a crop from a tightly-packed RGB frame buffer (HxWx3, row-major) into a new
 * buffer. Kept dependency-free so it can run on raw camera bytes without an image library.
 */
export function cropRgb(rgb: Uint8Array, width: number, rect: CropRect): { data: Uint8Array; width: number; height: number } {
  const out = new Uint8Array(rect.w * rect.h * 3);
  for (let row = 0; row < rect.h; row++) {
    const srcRow = (rect.y + row) * width + rect.x;
    const dstRow = row * rect.w;
    for (let col = 0; col < rect.w; col++) {
      const s = (srcRow + col) * 3;
      const d = (dstRow + col) * 3;
      out[d] = rgb[s];
      out[d + 1] = rgb[s + 1];
      out[d + 2] = rgb[s + 2];
    }
  }
  return { data: out, width: rect.w, height: rect.h };
}
