import { MODES, TransportMode } from '../types';

/**
 * Weak auto-labeling of collected windows from GPS speed (round 77). For semi-supervised
 * collection we can attach a coarse transport-mode label to a window using the
 * simultaneous GPS speed. This is an HONEST weak label: speed alone cannot separate
 * run/bike/vehicle in their overlapping ranges, so the confidence is deliberately low in
 * ambiguous bands and the label is only meant to bootstrap, not replace, real labels.
 * Pure + testable.
 */
export interface AutoLabel {
  mode: TransportMode;
  confidence: number; // 0..1 — low in overlap zones
}

export function autoLabelFromGps(speedMps: number): AutoLabel {
  const v = Math.max(0, speedMps);
  // Centres (m/s) of each mode's typical speed and a spread for confidence falloff.
  const bands: { mode: TransportMode; lo: number; hi: number; conf: number }[] = [
    { mode: 'still', lo: 0, hi: 0.4, conf: 0.9 },
    { mode: 'walk', lo: 0.6, hi: 2.0, conf: 0.8 },
    { mode: 'run', lo: 2.6, hi: 4.5, conf: 0.55 },
    { mode: 'bike', lo: 5.0, hi: 9.0, conf: 0.45 },
    { mode: 'vehicle', lo: 13, hi: Infinity, conf: 0.7 },
  ];
  for (const b of bands) {
    if (v >= b.lo && v <= b.hi) return { mode: b.mode, confidence: b.conf };
  }
  // In a gap between bands: pick the nearest band but with reduced confidence.
  let best: { mode: TransportMode; conf: number } = { mode: 'still', conf: 0.2 };
  let bestDist = Infinity;
  for (const b of bands) {
    const d = v < b.lo ? b.lo - v : v - b.hi;
    if (d < bestDist) {
      bestDist = d;
      best = { mode: b.mode, conf: b.conf * 0.4 };
    }
  }
  return { mode: best.mode, confidence: Math.max(0.15, best.conf) };
}

/** Tally weak labels into per-mode counts (aligned with MODES). */
export function tallyAutoLabels(speeds: number[]): Record<TransportMode, number> {
  const counts = Object.fromEntries(MODES.map((m) => [m, 0])) as Record<TransportMode, number>;
  for (const v of speeds) counts[autoLabelFromGps(v).mode]++;
  return counts;
}
