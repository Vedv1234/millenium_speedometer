/**
 * Bulb localization within a traffic-light box (round 86). A vertical light has red on top, amber
 * in the middle, green at the bottom; splitting the box into thirds and finding the lit one (by
 * brightness + saturation) both localizes the bulb and cross-checks the colour classification
 * (position should agree with hue). Pure + testable. Region is a packed RGB box w×h.
 */
import { rgbToHsv } from '../seg/colorspace';
import { dominantSignalColor, ColorVote } from './hsvColor';

export interface ThirdStats {
  index: 0 | 1 | 2; // 0 top, 1 mid, 2 bottom
  brightness: number; // mean V (0..1)
  saturation: number; // mean S
  litScore: number; // brightness * saturation
  color: ColorVote;
}

/** Split a packed RGB box vertically into three equal bands and stat each. */
export function analyzeThirds(rgb: Uint8Array, width: number, height: number): ThirdStats[] {
  const bandH = Math.max(1, Math.floor(height / 3));
  const out: ThirdStats[] = [];
  for (let b = 0; b < 3; b++) {
    const y0 = b * bandH;
    const y1 = b === 2 ? height : (b + 1) * bandH;
    const slice = rgb.slice(y0 * width * 3, y1 * width * 3);
    let sv = 0;
    let ss = 0;
    let count = 0;
    for (let i = 0; i < slice.length; i += 3) {
      const [, s, v] = rgbToHsv(slice[i], slice[i + 1], slice[i + 2]);
      sv += v;
      ss += s;
      count++;
    }
    const brightness = count > 0 ? sv / count : 0;
    const saturation = count > 0 ? ss / count : 0;
    out.push({ index: b as 0 | 1 | 2, brightness, saturation, litScore: brightness * saturation, color: dominantSignalColor(slice) });
  }
  return out;
}

/** Index of the brightest-saturated ("lit") third, or -1 if nothing is clearly lit. */
export function litThird(thirds: ThirdStats[], minLit = 0.05): number {
  let best = 0;
  let bestIdx = -1;
  for (const t of thirds) {
    if (t.litScore > best) {
      best = t.litScore;
      bestIdx = t.index;
    }
  }
  return best < minLit ? -1 : bestIdx;
}
