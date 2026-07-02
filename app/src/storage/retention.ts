/**
 * Trip-retention policy (integration round). The `retentionMaxAgeDays` / `retentionMaxCount`
 * settings let users cap how much history is kept; this pure selector decides which trips to prune
 * (favourites are always kept). The storage layer feeds it summaries and deletes the returned ids.
 * Pure + testable.
 */
export interface RetentionItem {
  id: string;
  startedUtc: string;
  favorite?: boolean;
}

/**
 * Ids to prune given the policy. Age: older than maxAgeDays. Count: keep only the newest maxCount.
 * 0 disables a rule. Favourites are never pruned.
 */
export function selectTripsToPrune(items: RetentionItem[], maxAgeDays: number, maxCount: number, now = Date.now()): string[] {
  const prunable = items.filter((t) => !t.favorite);
  const toPrune = new Set<string>();

  if (maxAgeDays > 0) {
    const cutoff = now - maxAgeDays * 86400000;
    for (const t of prunable) {
      if (new Date(t.startedUtc).getTime() < cutoff) toPrune.add(t.id);
    }
  }

  if (maxCount > 0) {
    // Keep the newest `maxCount` (by start time); the rest are pruned.
    const sorted = [...prunable].sort((a, b) => new Date(b.startedUtc).getTime() - new Date(a.startedUtc).getTime());
    for (const t of sorted.slice(maxCount)) toPrune.add(t.id);
  }

  return [...toPrune];
}
