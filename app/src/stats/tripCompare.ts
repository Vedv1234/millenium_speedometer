import type { TripSummary } from '../storage/trips';

/**
 * Field-by-field trip comparison with labeled deltas (feature 4). Pure + testable.
 */
export interface CompareRow {
  label: string;
  aValue: number;
  bValue: number;
  deltaPct: number; // b relative to a
  winner: 'a' | 'b' | 'tie';
}

const FIELDS: { label: string; sel: (t: TripSummary) => number; higherBetter: boolean }[] = [
  { label: 'Distance', sel: (t) => t.distanceM, higherBetter: true },
  { label: 'Avg speed', sel: (t) => t.avgSpeedMps, higherBetter: true },
  { label: 'Max speed', sel: (t) => t.maxSpeedMps, higherBetter: true },
  { label: 'Duration', sel: (t) => t.durationMs, higherBetter: true },
  { label: 'Climb', sel: (t) => t.elevationGainM, higherBetter: true },
  { label: 'Smoothness', sel: (t) => t.smoothnessScore, higherBetter: true },
];

export function compareTrips(a: TripSummary, b: TripSummary): CompareRow[] {
  return FIELDS.map(({ label, sel, higherBetter }) => {
    const av = sel(a), bv = sel(b);
    const deltaPct = av > 0 ? Math.round(((bv - av) / av) * 100) : 0;
    let winner: CompareRow['winner'] = 'tie';
    if (av !== bv) winner = (bv > av) === higherBetter ? 'b' : 'a';
    return { label, aValue: av, bValue: bv, deltaPct, winner };
  });
}
