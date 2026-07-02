import type { TripSummary } from '../storage/trips';

/**
 * Trip text search (feature 5). Pure + testable.
 * Matches against name, mode, and tags; supports multi-word AND queries.
 */
export function matchesQuery(trip: TripSummary, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  const haystack = [trip.name ?? '', trip.mode, trip.note ?? '', ...(trip.tags ?? [])].join(' ').toLowerCase();
  return q.split(/\s+/).every((term) => haystack.includes(term));
}

export function filterTrips(trips: TripSummary[], query: string): TripSummary[] {
  if (!query.trim()) return trips;
  return trips.filter((t) => matchesQuery(t, query));
}
