import type { TripSummary } from '../storage/trips';

/**
 * Pure aggregation helpers for personal bests, daily goal progress, and streaks
 * (features 8 & 9). Kept side-effect free so they're unit-tested directly.
 */

export interface PersonalBests {
  topSpeedMps: number;
  longestDistanceM: number;
  longestDurationMs: number;
  bestSmoothness: number;
}

export function personalBests(trips: TripSummary[]): PersonalBests {
  return {
    topSpeedMps: Math.max(0, ...trips.map((t) => t.maxSpeedMps)),
    longestDistanceM: Math.max(0, ...trips.map((t) => t.distanceM)),
    longestDurationMs: Math.max(0, ...trips.map((t) => t.durationMs)),
    bestSmoothness: Math.max(0, ...trips.map((t) => t.smoothnessScore)),
  };
}

/** Returns true if `trip` set a new top-speed record vs the others. */
export function isTopSpeedRecord(trip: TripSummary, others: TripSummary[]): boolean {
  const prev = Math.max(0, ...others.filter((t) => t.id !== trip.id).map((t) => t.maxSpeedMps));
  return trip.maxSpeedMps > prev;
}

/** Distance (metres) covered today (local day). */
export function distanceToday(trips: TripSummary[], now = Date.now()): number {
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  return trips
    .filter((t) => new Date(t.startedUtc).getTime() >= start.getTime())
    .reduce((s, t) => s + t.distanceM, 0);
}

/** Fraction [0,1] of the daily distance goal met today (0 if no goal). */
export function dailyGoalProgress(trips: TripSummary[], goalKm: number, now = Date.now()): number {
  if (goalKm <= 0) return 0;
  return Math.min(1, distanceToday(trips, now) / (goalKm * 1000));
}

/**
 * Consecutive-day streak of meeting the daily goal, counting back from today.
 * If today's goal isn't met yet, the streak counts back from yesterday (today still in
 * progress), so a streak isn't prematurely broken mid-day.
 */
export function goalStreak(trips: TripSummary[], goalKm: number, now = Date.now()): number {
  if (goalKm <= 0) return 0;
  const goalM = goalKm * 1000;
  const perDay = new Map<string, number>();
  for (const t of trips) {
    const d = new Date(t.startedUtc);
    const key = dayKey(d);
    perDay.set(key, (perDay.get(key) ?? 0) + t.distanceM);
  }
  let streak = 0;
  const cursor = new Date(now);
  // If today not yet met, start counting from yesterday.
  if ((perDay.get(dayKey(cursor)) ?? 0) < goalM) cursor.setDate(cursor.getDate() - 1);
  while ((perDay.get(dayKey(cursor)) ?? 0) >= goalM) {
    streak++;
    cursor.setDate(cursor.getDate() - 1);
  }
  return streak;
}

function dayKey(d: Date): string {
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
}
