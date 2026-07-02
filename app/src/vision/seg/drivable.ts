/**
 * Drivable-area analysis (round 81). From the argmax LabelMask, measure how much of the scene
 * is drivable road and how far the road extends straight ahead (a cheap forward-clearance cue
 * that complements the round-80 monocular approach/TTC). Pure + testable.
 */
import { LabelMask } from './mask';

/** Fraction of the frame labeled as the drivable `roadClass` (0..1). */
export function drivableRatio(m: LabelMask, roadClass: number): number {
  let n = 0;
  for (let i = 0; i < m.data.length; i++) if (m.data[i] === roadClass) n++;
  return m.data.length > 0 ? n / m.data.length : 0;
}

/**
 * Scan the center column upward from the bottom and return the fraction of frame height that is
 * continuously road before the first non-road pixel (an obstacle, horizon, or stopped traffic).
 * 1 = road all the way up; 0 = blocked immediately. `tolerance` allows brief non-road gaps.
 */
export function clearAheadFraction(m: LabelMask, roadClass: number, tolerance = 1): number {
  const { width: w, height: h, data } = m;
  if (h === 0) return 0;
  const cx = (w / 2) | 0;
  let clear = 0;
  let gap = 0;
  for (let y = h - 1; y >= 0; y--) {
    if (data[y * w + cx] === roadClass) {
      clear = h - y;
      gap = 0;
    } else if (++gap > tolerance) {
      break;
    }
  }
  return clear / h;
}

/**
 * Horizontal road extent at row `y` (default mid-frame): fraction of the row that is road. A
 * narrowing road extent ahead is a useful "lane merging / road ends" hint.
 */
export function roadWidthAt(m: LabelMask, roadClass: number, yFrac = 0.6): number {
  const { width: w, height: h, data } = m;
  if (w === 0) return 0;
  const y = Math.min(h - 1, Math.max(0, Math.round(yFrac * (h - 1))));
  let n = 0;
  for (let x = 0; x < w; x++) if (data[y * w + x] === roadClass) n++;
  return n / w;
}
