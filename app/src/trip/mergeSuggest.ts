import type { TripSummary } from '../storage/trips';

/**
 * Suggest merges for consecutive same-mode trips that ended/started close in time
 * (feature 7) — e.g. a trip accidentally split by a stop. Pure + testable.
 */
export interface MergeSuggestion {
  earlierId: string;
  laterId: string;
  gapMin: number;
}

export function suggestMerges(trips: TripSummary[], gapThresholdMin = 10): MergeSuggestion[] {
  const sorted = [...trips]
    .filter((t) => !isNaN(new Date(t.startedUtc).getTime()))
    .sort((a, b) => new Date(a.startedUtc).getTime() - new Date(b.startedUtc).getTime());
  const out: MergeSuggestion[] = [];
  for (let i = 1; i < sorted.length; i++) {
    const prev = sorted[i - 1];
    const cur = sorted[i];
    if (prev.mode !== cur.mode) continue;
    const prevEnd = new Date(prev.startedUtc).getTime() + prev.durationMs;
    const gapMs = new Date(cur.startedUtc).getTime() - prevEnd;
    const gapMin = gapMs / 60000;
    if (gapMin >= 0 && gapMin <= gapThresholdMin) {
      out.push({ earlierId: prev.id, laterId: cur.id, gapMin: +gapMin.toFixed(1) });
    }
  }
  return out;
}
