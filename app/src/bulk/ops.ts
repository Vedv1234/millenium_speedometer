import type { TripSummary } from '../storage/trips';
import type { TransportMode } from '../types';

/**
 * Pure transforms + selection analytics for bulk trip editing (features 1–6).
 * These return new summary arrays (for optimistic UI); persistence lives in storage.
 */
export interface SelectionStats {
  count: number;
  distanceM: number;
  durationMs: number;
  elevationGainM: number;
}

export function selectionStats(summaries: TripSummary[], ids: string[]): SelectionStats {
  const set = new Set(ids);
  return summaries.filter((t) => set.has(t.id)).reduce(
    (a, t) => ({ count: a.count + 1, distanceM: a.distanceM + t.distanceM, durationMs: a.durationMs + t.durationMs, elevationGainM: a.elevationGainM + t.elevationGainM }),
    { count: 0, distanceM: 0, durationMs: 0, elevationGainM: 0 }
  );
}

/** Distinct modes present in the selection. */
export function selectionModes(summaries: TripSummary[], ids: string[]): TransportMode[] {
  const set = new Set(ids);
  return [...new Set(summaries.filter((t) => set.has(t.id)).map((t) => t.mode))] as TransportMode[];
}

/** Add a tag to a summary's list if not already present. */
export function mergeTag(existing: string[] | undefined, tag: string): string[] {
  const t = tag.trim();
  const list = existing ?? [];
  return t && !list.includes(t) ? [...list, t] : list;
}

export function applyTagToSummaries(summaries: TripSummary[], ids: string[], tag: string): TripSummary[] {
  const set = new Set(ids);
  return summaries.map((t) => (set.has(t.id) ? { ...t, tags: mergeTag(t.tags, tag) } : t));
}

export function setModeOnSummaries(summaries: TripSummary[], ids: string[], mode: TransportMode): TripSummary[] {
  const set = new Set(ids);
  return summaries.map((t) => (set.has(t.id) ? { ...t, mode } : t));
}

export function setFavoriteOnSummaries(summaries: TripSummary[], ids: string[], favorite: boolean): TripSummary[] {
  const set = new Set(ids);
  return summaries.map((t) => (set.has(t.id) ? { ...t, favorite } : t));
}
