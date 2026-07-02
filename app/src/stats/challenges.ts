import type { TripSummary } from '../storage/trips';

/**
 * Weekly challenges generated from recent activity (features 1, 2). Pure + testable.
 */
export type ChallengeType = 'distance' | 'elevation' | 'duration' | 'count';

export interface Challenge {
  type: ChallengeType;
  label: string;
  target: number; // km / m / minutes / trips
  current: number;
  fraction: number; // 0..1
  done: boolean;
}

function windowTrips(trips: TripSummary[], days: number, now: number): TripSummary[] {
  const cutoff = now - days * 86400000;
  return trips.filter((t) => {
    const d = new Date(t.startedUtc).getTime();
    return !isNaN(d) && d >= cutoff && d <= now;
  });
}

function progress(type: ChallengeType, target: number, week: TripSummary[]): Challenge {
  let current = 0;
  switch (type) {
    case 'distance': current = week.reduce((s, t) => s + t.distanceM, 0) / 1000; break;
    case 'elevation': current = week.reduce((s, t) => s + t.elevationGainM, 0); break;
    case 'duration': current = week.reduce((s, t) => s + t.durationMs, 0) / 60000; break;
    case 'count': current = week.length; break;
  }
  current = +current.toFixed(1);
  const fraction = target > 0 ? Math.min(1, current / target) : 0;
  const unit = type === 'distance' ? 'km' : type === 'elevation' ? 'm climb' : type === 'duration' ? 'min' : 'trips';
  return { type, label: `${target} ${unit} this week`, target, current, fraction: +fraction.toFixed(2), done: current >= target };
}

/** Progress on a specific challenge over the last 7 days. */
export function challengeProgress(trips: TripSummary[], type: ChallengeType, target: number, now = Date.now()): Challenge {
  return progress(type, target, windowTrips(trips, 7, now));
}

/**
 * Suggest 3 weekly challenges scaled ~20% above the trailing 4-week average so they're
 * achievable but a stretch.
 */
export function suggestChallenges(trips: TripSummary[], now = Date.now()): Challenge[] {
  const month = windowTrips(trips, 28, now);
  const weeklyDistKm = month.reduce((s, t) => s + t.distanceM, 0) / 1000 / 4;
  const weeklyClimb = month.reduce((s, t) => s + t.elevationGainM, 0) / 4;
  const weeklyTrips = month.length / 4;
  const week = windowTrips(trips, 7, now);
  const distTarget = Math.max(10, Math.round((weeklyDistKm * 1.2) / 5) * 5);
  const climbTarget = Math.max(100, Math.round((weeklyClimb * 1.2) / 50) * 50);
  const countTarget = Math.max(3, Math.ceil(weeklyTrips * 1.2));
  return [
    progress('distance', distTarget, week),
    progress('elevation', climbTarget, week),
    progress('count', countTarget, week),
  ];
}
