import type { TripSummary } from '../storage/trips';

/**
 * Easy/hard training balance (feature 9). Pure + testable.
 * Classifies each trip's effort by its average speed relative to the per-mode median,
 * then reports the share of *time* spent easy vs hard. Polarized training is ~80/20.
 */
export interface EffortBalance {
  easyPct: number;
  hardPct: number;
  polarized: boolean; // close to the 80/20 ideal
}

function medianByMode(trips: TripSummary[]): Map<string, number> {
  const byMode = new Map<string, number[]>();
  for (const t of trips) {
    if (t.avgSpeedMps <= 0) continue;
    const a = byMode.get(t.mode) ?? [];
    a.push(t.avgSpeedMps);
    byMode.set(t.mode, a);
  }
  const med = new Map<string, number>();
  for (const [m, arr] of byMode) {
    const s = [...arr].sort((x, y) => x - y);
    med.set(m, s[Math.floor(s.length / 2)]);
  }
  return med;
}

export function easyHardRatio(trips: TripSummary[]): EffortBalance {
  const med = medianByMode(trips);
  let easyMs = 0, hardMs = 0;
  for (const t of trips) {
    if (t.avgSpeedMps <= 0) continue;
    const m = med.get(t.mode) ?? t.avgSpeedMps;
    // "hard" if meaningfully above the median pace for that mode
    if (t.avgSpeedMps > m * 1.05) hardMs += t.durationMs;
    else easyMs += t.durationMs;
  }
  const total = easyMs + hardMs;
  if (total === 0) return { easyPct: 0, hardPct: 0, polarized: false };
  const easyPct = Math.round((easyMs / total) * 100);
  const hardPct = 100 - easyPct;
  return { easyPct, hardPct, polarized: easyPct >= 70 && easyPct <= 90 };
}
