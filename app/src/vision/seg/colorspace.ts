/**
 * Colour-space preprocessing for segmentation input (round 81). Pure helpers used to turn a
 * raw uint8 RGB frame into the normalized float tensor the model expects, plus grayscale/HSV
 * conversions handy for classical lane-marking enhancement. Mirrors the ImageNet normalization
 * already used by the sign models so train/serve preprocessing stays identical.
 */

/** Rec. 601 luma for one RGB pixel (0..255). */
export function rgbToGray(r: number, g: number, b: number): number {
  return 0.299 * r + 0.587 * g + 0.114 * b;
}

/** Grayscale a packed RGB buffer → one luma byte per pixel. */
export function grayscale(rgb: Uint8Array): Uint8Array {
  const n = (rgb.length / 3) | 0;
  const out = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    const s = i * 3;
    out[i] = Math.round(rgbToGray(rgb[s], rgb[s + 1], rgb[s + 2]));
  }
  return out;
}

/** RGB (0..255) → HSV with h in [0,360), s,v in [0,1]. Useful for isolating bright lane paint. */
export function rgbToHsv(r: number, g: number, b: number): [number, number, number] {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const d = max - min;
  let h = 0;
  if (d > 0) {
    if (max === rn) h = ((gn - bn) / d) % 6;
    else if (max === gn) h = (bn - rn) / d + 2;
    else h = (rn - gn) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
  }
  const s = max === 0 ? 0 : d / max;
  return [h, s, max];
}

/** Normalize a packed RGB frame to NHWC float with per-channel ImageNet (mean/std on 0..1). */
export function normalizeImageNet(rgb: Uint8Array, mean: number[], std: number[]): Float32Array {
  const out = new Float32Array(rgb.length);
  for (let i = 0; i < rgb.length; i += 3) {
    for (let c = 0; c < 3; c++) out[i + c] = (rgb[i + c] / 255 - mean[c]) / std[c];
  }
  return out;
}
