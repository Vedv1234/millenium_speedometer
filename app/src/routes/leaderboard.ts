import type { TripSummary } from '../storage/trips';

/**
 * Rank attempts of the same route (features 5, 6). Pure + testable.
 * Attempts are ranked fastest-first by duration (they share a route, so distance is
 * comparable). Each row carries its gap behind the leader.
 */
export interface LeaderRow {
  rank: number;
  id: string;
  durationMs: number;
  startedUtc: string;
  name?: string;
  gapMs: number; // behind the fastest
}

export function attemptLeaderboard(attempts: TripSummary[]): LeaderRow[] {
  const sorted = [...attempts]
    .filter((t) => t.durationMs > 0)
    .sort((a, b) => a.durationMs - b.durationMs);
  const best = sorted.length ? sorted[0].durationMs : 0;
  return sorted.map((t, i) => ({
    rank: i + 1,
    id: t.id,
    durationMs: t.durationMs,
    startedUtc: t.startedUtc,
    name: t.name,
    gapMs: t.durationMs - best,
  }));
}

/** The fastest attempt (route PR), or null. */
export function routePR(attempts: TripSummary[]): TripSummary | null {
  const valid = attempts.filter((t) => t.durationMs > 0);
  if (valid.length === 0) return null;
  return valid.reduce((best, t) => (t.durationMs < best.durationMs ? t : best));
}

/** True if `candidate` is the fastest among all attempts (a new route PR). */
export function isRoutePR(candidate: TripSummary, attempts: TripSummary[]): boolean {
  const pr = routePR(attempts);
  return !!pr && pr.id === candidate.id && attempts.filter((t) => t.durationMs > 0).length > 1;
}
