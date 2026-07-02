/**
 * HSV signal-colour classification (round 86). Traffic-light state is fundamentally a colour
 * question, so a hue-based classifier (with red's wraparound handled) is a strong, model-free
 * signal — and the fallback when traffic_light.tflite isn't loaded. Pure + testable; mirrored in
 * training/vision/tl_ops.py.
 */
import { rgbToHsv } from '../seg/colorspace';

export type SignalColor = 'red' | 'amber' | 'green' | 'none';

/** Classify one HSV pixel (h in [0,360), s,v in [0,1]) into a signal colour, or none if dim/grey. */
export function classifyHsv(h: number, s: number, v: number, minS = 0.4, minV = 0.4): SignalColor {
  if (s < minS || v < minV) return 'none';
  if (h < 20 || h >= 335) return 'red';
  if (h >= 20 && h < 70) return 'amber';
  if (h >= 70 && h < 175) return 'green';
  return 'none';
}

export interface ColorVote {
  color: SignalColor;
  fraction: number; // share of non-"none" pixels with the winning colour
  litFraction: number; // share of pixels that are saturated/bright (lit)
}

/**
 * Vote the dominant signal colour over a packed RGB region (length = w*h*3). Returns the winning
 * colour, its fraction of the lit pixels, and how lit the region is overall.
 */
export function dominantSignalColor(rgb: Uint8Array, minS = 0.4, minV = 0.4): ColorVote {
  const counts: Record<SignalColor, number> = { red: 0, amber: 0, green: 0, none: 0 };
  const n = (rgb.length / 3) | 0;
  for (let i = 0; i < rgb.length; i += 3) {
    const [h, s, v] = rgbToHsv(rgb[i], rgb[i + 1], rgb[i + 2]);
    counts[classifyHsv(h, s, v, minS, minV)]++;
  }
  const lit = counts.red + counts.amber + counts.green;
  let best: SignalColor = 'none';
  let bestN = 0;
  for (const c of ['red', 'amber', 'green'] as SignalColor[]) {
    if (counts[c] > bestN) {
      bestN = counts[c];
      best = c;
    }
  }
  return { color: lit > 0 ? best : 'none', fraction: lit > 0 ? bestN / lit : 0, litFraction: n > 0 ? lit / n : 0 };
}
