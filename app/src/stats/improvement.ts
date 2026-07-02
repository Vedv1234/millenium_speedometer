import type { TripSummary } from '../storage/trips';
import type { TransportMode } from '../types';

/**
 * Improvement rate for a mode (feature 11): % change in average speed between the
 * earlier and later halves of your history. Pure + testable.
 */
export interface Improvement {
  pctChange: number; // + = faster now
  earlierAvgMps: number;
  laterAvgMps: number;
  samples: number;
}

export function improvementRate(trips: TripSummary[], mode: TransportMode): Improvement {
  const sorted = trips
    .filter((t) => t.mode === mode && t.avgSpeedMps > 0)
    .sort((a, b) => new Date(a.startedUtc).getTime() - new Date(b.startedUtc).getTime());
  const n = sorted.length;
  if (n < 4) return { pctChange: 0, earlierAvgMps: 0, laterAvgMps: 0, samples: n };
  const mid = Math.floor(n / 2);
  const mean = (arr: TripSummary[]) => arr.reduce((s, t) => s + t.avgSpeedMps, 0) / arr.length;
  const earlier = mean(sorted.slice(0, mid));
  const later = mean(sorted.slice(mid));
  const pctChange = earlier > 0 ? +(((later - earlier) / earlier) * 100).toFixed(1) : 0;
  return { pctChange, earlierAvgMps: +earlier.toFixed(2), laterAvgMps: +later.toFixed(2), samples: n };
}
