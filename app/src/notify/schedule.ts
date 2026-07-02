import type { TripSummary } from '../storage/trips';

/**
 * Pure reminder-scheduling logic (features 1, 2). No native deps so it's unit-testable;
 * the OS scheduling wrapper lives in reminders.ts.
 */

/** Milliseconds of the next occurrence of a daily local time. */
export function nextDailyTime(hour: number, minute: number, now = Date.now()): number {
  const d = new Date(now);
  const target = new Date(d.getFullYear(), d.getMonth(), d.getDate(), hour, minute, 0, 0);
  if (target.getTime() <= now) target.setDate(target.getDate() + 1);
  return target.getTime();
}

/** Whether a "get moving" reminder is due: no trip today and past the reminder hour. */
export function reminderDue(trips: TripSummary[], reminderHour: number, now = Date.now()): boolean {
  const today = new Date(now).toDateString();
  const movedToday = trips.some((t) => new Date(t.startedUtc).toDateString() === today);
  if (movedToday) return false;
  return new Date(now).getHours() >= reminderHour;
}
