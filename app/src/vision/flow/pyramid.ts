/**
 * Image pyramid for coarse-to-fine optical flow (round 83). A 2×2 box-average downsample halves
 * the resolution so large inter-frame motions become small at the coarse level (where single-
 * level LK is valid), then refine downward. Pure + testable.
 */
import { Gray } from './gradients';

/** Halve resolution by averaging 2×2 blocks. */
export function downsample2x(img: Gray): Gray {
  const { width: w, height: h, data } = img;
  const ow = Math.max(1, w >> 1);
  const oh = Math.max(1, h >> 1);
  const out = new Float32Array(ow * oh);
  for (let y = 0; y < oh; y++) {
    for (let x = 0; x < ow; x++) {
      const sx = x * 2;
      const sy = y * 2;
      const x1 = Math.min(w - 1, sx + 1);
      const y1 = Math.min(h - 1, sy + 1);
      out[y * ow + x] = (data[sy * w + sx] + data[sy * w + x1] + data[y1 * w + sx] + data[y1 * w + x1]) / 4;
    }
  }
  return { width: ow, height: oh, data: out };
}

/** Build a `levels`-deep pyramid, finest (original) first. */
export function buildPyramid(img: Gray, levels: number): Gray[] {
  const out: Gray[] = [img];
  for (let i = 1; i < levels; i++) {
    const prev = out[out.length - 1];
    if (prev.width < 4 || prev.height < 4) break;
    out.push(downsample2x(prev));
  }
  return out;
}
