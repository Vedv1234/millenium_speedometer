import type { TripSummary } from '../storage/trips';

/**
 * Inactivity reminders (features 7, 8). Pure + testable.
 */

/** Whole days since the most recent trip; Infinity if there are no trips. */
export function daysSinceLastTrip(trips: TripSummary[], now = Date.now()): number {
  let latest = -Infinity;
  for (const t of trips) {
    const d = new Date(t.startedUtc).getTime();
    if (!isNaN(d) && d > latest) latest = d;
  }
  if (latest === -Infinity) return Infinity;
  return Math.floor((now - latest) / 86400000);
}

export interface InactivityStatus {
  due: boolean;
  days: number;
  message: string;
}

export function inactivityStatus(trips: TripSummary[], thresholdDays = 3, now = Date.now()): InactivityStatus {
  const days = daysSinceLastTrip(trips, now);
  if (days === Infinity) {
    return { due: false, days: 0, message: 'No trips yet — record your first!' };
  }
  if (thresholdDays > 0 && days >= thresholdDays) {
    return { due: true, days, message: `It's been ${days} day${days === 1 ? '' : 's'} since your last trip. Time to move!` };
  }
  return { due: false, days, message: days === 0 ? 'You moved today. 🎉' : `Last trip ${days} day${days === 1 ? '' : 's'} ago.` };
}
