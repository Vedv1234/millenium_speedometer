import type { TripSummary } from '../storage/trips';

/**
 * Suggest a single stretch goal based on the longest trip so far (feature 10).
 * Pure + testable.
 */
export interface NextGoal {
  label: string;
  targetKm: number;
  bestKm: number;
}

const LADDER = [5, 10, 21.097, 42.195, 50, 75, 100, 160, 200];

export function suggestNextGoal(trips: TripSummary[]): NextGoal | null {
  if (trips.length === 0) return null;
  const bestKm = Math.max(...trips.map((t) => t.distanceM)) / 1000;
  const next = LADDER.find((d) => d > bestKm * 1.05); // need a real stretch
  if (next == null) {
    const target = Math.ceil((bestKm * 1.1) / 10) * 10;
    return { label: `Push past your longest: aim for ${target} km`, targetKm: target, bestKm: +bestKm.toFixed(1) };
  }
  const nice = next === 21.097 ? 'a half marathon (21.1 km)' : next === 42.195 ? 'a marathon (42.2 km)' : `${next} km`;
  return { label: `Your longest is ${bestKm.toFixed(1)} km — try ${nice}`, targetKm: next, bestKm: +bestKm.toFixed(1) };
}
