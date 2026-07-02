import type { TripSummary } from '../storage/trips';

/**
 * "Trip of the week" highlight (feature 12). Pure + testable.
 * Scores recent trips on a normalized blend of distance, climb and top speed and
 * returns the standout.
 */
export function tripOfTheWeek(trips: TripSummary[], now = Date.now()): TripSummary | null {
  const cutoff = now - 7 * 86400000;
  const week = trips.filter((t) => {
    const d = new Date(t.startedUtc).getTime();
    return !isNaN(d) && d >= cutoff;
  });
  if (week.length === 0) return null;
  const maxDist = Math.max(...week.map((t) => t.distanceM)) || 1;
  const maxClimb = Math.max(...week.map((t) => t.elevationGainM)) || 1;
  const maxSpeed = Math.max(...week.map((t) => t.maxSpeedMps)) || 1;
  const score = (t: TripSummary) => t.distanceM / maxDist + t.elevationGainM / maxClimb + t.maxSpeedMps / maxSpeed;
  return week.reduce((best, t) => (score(t) > score(best) ? t : best));
}
