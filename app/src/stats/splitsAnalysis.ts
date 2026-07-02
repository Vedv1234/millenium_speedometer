import { Trip } from '../types';
import { computeAutoSplits } from './autoSplits';

/**
 * Consistency and extremes across auto-splits (features 3, 4). Pure + testable.
 */
export function splitConsistency(trip: Trip, unitM: number): number {
  const paces = computeAutoSplits(trip, unitM).map((s) => s.paceSecPerUnit);
  if (paces.length < 2) return 0;
  const mean = paces.reduce((a, b) => a + b, 0) / paces.length;
  const variance = paces.reduce((a, b) => a + (b - mean) ** 2, 0) / paces.length;
  return +Math.sqrt(variance).toFixed(1); // seconds std dev between splits
}

export interface SplitExtremes {
  fastestIndex: number | null;
  slowestIndex: number | null;
}

export function fastestSlowestSplit(trip: Trip, unitM: number): SplitExtremes {
  const splits = computeAutoSplits(trip, unitM);
  if (splits.length === 0) return { fastestIndex: null, slowestIndex: null };
  let fastest = 0;
  let slowest = 0;
  for (let i = 1; i < splits.length; i++) {
    if (splits[i].paceSecPerUnit < splits[fastest].paceSecPerUnit) fastest = i;
    if (splits[i].paceSecPerUnit > splits[slowest].paceSecPerUnit) slowest = i;
  }
  return { fastestIndex: splits[fastest].index, slowestIndex: splits[slowest].index };
}
