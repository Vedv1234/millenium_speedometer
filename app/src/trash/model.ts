import { Trip } from '../types';

/**
 * Soft-delete "trash" model (features 1–5). Pure + testable.
 * Deleted trips are kept with a timestamp and auto-purged after a retention window.
 */
export interface TrashEntry {
  trip: Trip;
  deletedAt: number;
}

/** Keep only entries still within the retention window. */
export function purgeExpired(entries: TrashEntry[], retentionDays: number, now = Date.now()): TrashEntry[] {
  if (retentionDays <= 0) return [];
  const cutoff = now - retentionDays * 86400000;
  return entries.filter((e) => e.deletedAt >= cutoff);
}

/** Days left before an entry is auto-purged (0 if already due). */
export function daysUntilPurge(entry: TrashEntry, retentionDays: number, now = Date.now()): number {
  const remaining = entry.deletedAt + retentionDays * 86400000 - now;
  return Math.max(0, Math.ceil(remaining / 86400000));
}

/** Count of entries that will be purged within `withinDays`. */
export function expiringCount(entries: TrashEntry[], retentionDays: number, withinDays: number, now = Date.now()): number {
  return entries.filter((e) => daysUntilPurge(e, retentionDays, now) <= withinDays).length;
}

export interface TrashSummary {
  count: number;
  distanceM: number;
}

export function trashSummary(entries: TrashEntry[]): TrashSummary {
  return { count: entries.length, distanceM: Math.round(entries.reduce((s, e) => s + e.trip.distanceM, 0)) };
}

/** Most-recently-deleted first. */
export function sortByDeleted(entries: TrashEntry[]): TrashEntry[] {
  return [...entries].sort((a, b) => b.deletedAt - a.deletedAt);
}
