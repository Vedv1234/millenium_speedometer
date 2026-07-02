/**
 * Image gradients for visual odometry (round 83). Sobel spatial derivatives are the foundation
 * for corner detection and Lucas–Kanade optical flow. Images are single-channel grayscale floats
 * (row-major). Pure + testable; mirrored in training/vision/flow_ops.py.
 */
export interface Gray {
  width: number;
  height: number;
  data: Float32Array;
}

/** Horizontal Sobel derivative ∂I/∂x (same size; 1-px border left 0). */
export function sobelX(img: Gray): Float32Array {
  const { width: w, height: h, data } = img;
  const out = new Float32Array(w * h);
  const at = (x: number, y: number) => data[y * w + x];
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      out[y * w + x] =
        -at(x - 1, y - 1) - 2 * at(x - 1, y) - at(x - 1, y + 1) +
        at(x + 1, y - 1) + 2 * at(x + 1, y) + at(x + 1, y + 1);
    }
  }
  return out;
}

/** Vertical Sobel derivative ∂I/∂y. */
export function sobelY(img: Gray): Float32Array {
  const { width: w, height: h, data } = img;
  const out = new Float32Array(w * h);
  const at = (x: number, y: number) => data[y * w + x];
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      out[y * w + x] =
        -at(x - 1, y - 1) - 2 * at(x, y - 1) - at(x + 1, y - 1) +
        at(x - 1, y + 1) + 2 * at(x, y + 1) + at(x + 1, y + 1);
    }
  }
  return out;
}

/** Per-pixel gradient magnitude from gx, gy. */
export function gradientMagnitude(gx: Float32Array, gy: Float32Array): Float32Array {
  const out = new Float32Array(gx.length);
  for (let i = 0; i < gx.length; i++) out[i] = Math.hypot(gx[i], gy[i]);
  return out;
}
