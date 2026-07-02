import type { TripSummary } from '../storage/trips';

/**
 * Climbing rollups (features 8, 9). Pure + testable.
 */
export interface ClimbByMode {
  mode: string;
  elevationGainM: number;
}

export function climbingByMode(trips: TripSummary[]): ClimbByMode[] {
  const map = new Map<string, number>();
  for (const t of trips) map.set(t.mode, (map.get(t.mode) ?? 0) + t.elevationGainM);
  return [...map.entries()]
    .map(([mode, m]) => ({ mode, elevationGainM: Math.round(m) }))
    .filter((e) => e.elevationGainM > 0)
    .sort((a, b) => b.elevationGainM - a.elevationGainM);
}

export interface BigClimb {
  id: string;
  startedUtc: string;
  elevationGainM: number;
  name?: string;
}

export function biggestClimbs(trips: TripSummary[], n = 5): BigClimb[] {
  return [...trips]
    .filter((t) => t.elevationGainM > 0)
    .sort((a, b) => b.elevationGainM - a.elevationGainM)
    .slice(0, n)
    .map((t) => ({ id: t.id, startedUtc: t.startedUtc, elevationGainM: Math.round(t.elevationGainM), name: t.name }));
}
