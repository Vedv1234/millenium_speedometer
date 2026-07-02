import type { TripSummary } from '../storage/trips';

/**
 * Per-trip personal-record detection (feature 10). Pure + testable — flags whether a
 * given trip is the all-time best in any category among the supplied history.
 */
export interface TripRecords {
  distance: boolean;
  topSpeed: boolean;
  duration: boolean;
  climb: boolean;
  labels: string[]; // human-readable badges, e.g. "Longest ride"
}

export function tripBadges(trip: TripSummary, others: TripSummary[]): TripRecords {
  const rest = others.filter((t) => t.id !== trip.id);
  const maxOf = (sel: (t: TripSummary) => number) => (rest.length ? Math.max(...rest.map(sel)) : -Infinity);
  const distance = trip.distanceM > maxOf((t) => t.distanceM);
  const topSpeed = trip.maxSpeedMps > maxOf((t) => t.maxSpeedMps);
  const duration = trip.durationMs > maxOf((t) => t.durationMs);
  const climb = trip.elevationGainM > maxOf((t) => t.elevationGainM);
  const labels: string[] = [];
  if (distance) labels.push('Longest ride 🏁');
  if (topSpeed) labels.push('Top speed ⚡');
  if (duration) labels.push('Longest duration ⏱️');
  if (climb) labels.push('Biggest climb ⛰️');
  return { distance, topSpeed, duration, climb, labels };
}
