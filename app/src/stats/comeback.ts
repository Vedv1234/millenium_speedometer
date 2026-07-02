import type { TripSummary } from '../storage/trips';

/**
 * Detect a "comeback" — returning to activity after a long layoff (feature 7).
 * Pure + testable.
 */
export interface Comeback {
  isComeback: boolean;
  layoffDays: number;
  message: string;
}

export function comebackDetection(trips: TripSummary[], minLayoffDays = 14, now = Date.now()): Comeback {
  const times = trips
    .map((t) => new Date(t.startedUtc).getTime())
    .filter((t) => !isNaN(t))
    .sort((a, b) => b - a); // newest first
  if (times.length < 2) return { isComeback: false, layoffDays: 0, message: '' };
  const last = times[0];
  // only consider it a comeback if the most recent trip is itself recent (<= 3 days old)
  if ((now - last) / 86400000 > 3) return { isComeback: false, layoffDays: 0, message: '' };
  const gapDays = Math.floor((last - times[1]) / 86400000);
  if (gapDays >= minLayoffDays) {
    return { isComeback: true, layoffDays: gapDays, message: `Welcome back! ${gapDays} days off — great to see you moving again. 💪` };
  }
  return { isComeback: false, layoffDays: gapDays, message: '' };
}
