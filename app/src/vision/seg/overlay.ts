/**
 * Mask → RGB overlay compositing (round 81). Tints each class with a palette colour and alpha-
 * blends it onto the source frame for the lane-assist preview. Pure (operates on byte buffers);
 * the React component just hands these buffers to an <Image>. Background (class 0) is left clear.
 */
import { LabelMask } from './mask';

export type RGB = [number, number, number];

/** Default palette: background (clear), road (green), lane marking (yellow), vehicle (red). */
export const DEFAULT_PALETTE: RGB[] = [
  [0, 0, 0], // 0 background — not drawn
  [40, 200, 120], // 1 road
  [240, 220, 60], // 2 lane marking
  [230, 70, 70], // 3 vehicle
];

/**
 * Alpha-blend the class palette over a packed RGB frame. `alpha` 0..1 is the overlay weight.
 * Class 0 is treated as transparent background. Returns a new buffer (does not mutate `rgb`).
 */
export function blendMaskRgb(rgb: Uint8Array, mask: LabelMask, palette: RGB[] = DEFAULT_PALETTE, alpha = 0.45): Uint8Array {
  const out = new Uint8Array(rgb);
  const n = mask.data.length;
  const a = Math.min(1, Math.max(0, alpha));
  for (let i = 0; i < n; i++) {
    const cls = mask.data[i];
    if (cls === 0 || cls >= palette.length) continue;
    const [pr, pg, pb] = palette[cls];
    const s = i * 3;
    out[s] = Math.round(rgb[s] * (1 - a) + pr * a);
    out[s + 1] = Math.round(rgb[s + 1] * (1 - a) + pg * a);
    out[s + 2] = Math.round(rgb[s + 2] * (1 - a) + pb * a);
  }
  return out;
}
