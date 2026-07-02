/**
 * Image intensity statistics (round 85). Brightness / contrast / entropy and a glare measure are
 * cheap, model-free features that (a) feed the heuristic scene fallback (day vs night, fog vs
 * clear) and (b) cross-check the model. Operate on a packed RGB frame. Pure + testable.
 */
import { rgbToGray } from '../seg/colorspace';

export interface ImageStats {
  brightness: number; // mean luma 0..255
  contrast: number; // luma std-dev
  entropy: number; // histogram entropy (bits)
  glare: number; // fraction of near-white pixels
}

/** 256-bin luma histogram (counts). */
export function lumaHistogram(rgb: Uint8Array): Float32Array {
  const hist = new Float32Array(256);
  for (let i = 0; i < rgb.length; i += 3) {
    const y = Math.min(255, Math.max(0, Math.round(rgbToGray(rgb[i], rgb[i + 1], rgb[i + 2]))));
    hist[y]++;
  }
  return hist;
}

export function imageStats(rgb: Uint8Array, glareThreshold = 245): ImageStats {
  const n = (rgb.length / 3) | 0;
  if (n === 0) return { brightness: 0, contrast: 0, entropy: 0, glare: 0 };
  const hist = lumaHistogram(rgb);
  let sum = 0;
  let glare = 0;
  for (let v = 0; v < 256; v++) {
    sum += v * hist[v];
    if (v >= glareThreshold) glare += hist[v];
  }
  const mean = sum / n;
  let varAcc = 0;
  let entropy = 0;
  for (let v = 0; v < 256; v++) {
    if (hist[v] > 0) {
      varAcc += hist[v] * (v - mean) * (v - mean);
      const p = hist[v] / n;
      entropy -= p * Math.log2(p);
    }
  }
  return { brightness: mean, contrast: Math.sqrt(varAcc / n), entropy, glare: glare / n };
}
