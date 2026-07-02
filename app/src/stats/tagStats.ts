import type { TripSummary } from '../storage/trips';

/**
 * Tag-based analytics (features 1, 2). Pure + testable.
 */
export interface TagStat {
  tag: string;
  count: number;
  distanceM: number;
  avgSpeedMps: number;
}

export function tagBreakdown(trips: TripSummary[]): TagStat[] {
  const map = new Map<string, { count: number; distanceM: number; speedSum: number }>();
  for (const t of trips) {
    for (const tag of t.tags ?? []) {
      const e = map.get(tag) ?? { count: 0, distanceM: 0, speedSum: 0 };
      e.count += 1;
      e.distanceM += t.distanceM;
      e.speedSum += t.avgSpeedMps;
      map.set(tag, e);
    }
  }
  return [...map.entries()]
    .map(([tag, e]) => ({ tag, count: e.count, distanceM: Math.round(e.distanceM), avgSpeedMps: +(e.speedSum / e.count).toFixed(2) }))
    .sort((a, b) => b.distanceM - a.distanceM);
}

export function topTags(trips: TripSummary[], n = 5): TagStat[] {
  return tagBreakdown(trips).slice(0, n);
}
