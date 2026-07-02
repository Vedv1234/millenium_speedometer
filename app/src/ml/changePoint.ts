import { TransportMode } from '../types';

/**
 * Activity-bout segmentation from a smoothed mode stream (round 77). A recorded session is
 * often multi-modal (walk to the car, drive, walk again). This collapses a per-window mode
 * stream into contiguous bouts and merges sub-threshold blips into their neighbors so a
 * single misclassified window doesn't fragment the timeline. Pure + testable.
 */
export interface Bout {
  mode: TransportMode;
  startIdx: number;
  endIdx: number; // inclusive
  length: number;
}

/** Collapse a mode stream into raw contiguous runs. */
export function runs(modes: TransportMode[]): Bout[] {
  const out: Bout[] = [];
  for (let i = 0; i < modes.length; i++) {
    const last = out[out.length - 1];
    if (last && last.mode === modes[i]) {
      last.endIdx = i;
      last.length++;
    } else {
      out.push({ mode: modes[i], startIdx: i, endIdx: i, length: 1 });
    }
  }
  return out;
}

/**
 * Segment into bouts, absorbing any run shorter than `minDwell` windows into the
 * surrounding mode. Iterates until stable.
 */
export function segmentModes(modes: TransportMode[], minDwell = 3): Bout[] {
  if (modes.length === 0) return [];
  let seq = modes.slice();
  let changed = true;
  let guard = 0;
  while (changed && guard++ < seq.length) {
    changed = false;
    const r = runs(seq);
    for (let i = 0; i < r.length; i++) {
      if (r[i].length < minDwell) {
        // Replace this short run with the longer neighboring mode.
        const prev = r[i - 1];
        const next = r[i + 1];
        const fill = !prev ? next?.mode : !next ? prev.mode : prev.length >= next.length ? prev.mode : next.mode;
        if (fill && fill !== r[i].mode) {
          for (let j = r[i].startIdx; j <= r[i].endIdx; j++) seq[j] = fill;
          changed = true;
          break;
        }
      }
    }
  }
  return runs(seq);
}
