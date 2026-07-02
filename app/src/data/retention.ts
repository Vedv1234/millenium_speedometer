import type { TripSummary } from '../storage/trips';

/**
 * Data-retention policy (features 4, 5). Pure + testable.
 * Prune trips older than maxAgeDays and/or beyond maxCount (keeping the newest).
 */
export interface RetentionPolicy {
  maxAgeDays: number; // 0 = no age limit
  maxCount: number; // 0 = no count limit
}

export interface RetentionPartition {
  keep: TripSummary[];
  prune: TripSummary[];
}

export function partitionByRetention(trips: TripSummary[], policy: RetentionPolicy, now = Date.now()): RetentionPartition {
  const sorted = [...trips].sort((a, b) => new Date(b.startedUtc).getTime() - new Date(a.startedUtc).getTime()); // newest first
  const keep: TripSummary[] = [];
  const prune: TripSummary[] = [];
  const ageCut = policy.maxAgeDays > 0 ? now - policy.maxAgeDays * 86400000 : -Infinity;
  for (let i = 0; i < sorted.length; i++) {
    const t = sorted[i];
    const ts = new Date(t.startedUtc).getTime();
    const tooOld = !isNaN(ts) && ts < ageCut;
    const overCount = policy.maxCount > 0 && i >= policy.maxCount;
    if (tooOld || overCount) prune.push(t);
    else keep.push(t);
  }
  return { keep, prune };
}

export interface RetentionSummary {
  count: number;
  distanceM: number;
}

export function retentionSummary(prune: TripSummary[]): RetentionSummary {
  return { count: prune.length, distanceM: Math.round(prune.reduce((s, t) => s + t.distanceM, 0)) };
}
