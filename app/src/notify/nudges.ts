import type { TripSummary } from '../storage/trips';
import { currentAndLongestActiveStreak } from '../stats/timeAggregate';

/**
 * Motivational nudges (features 3–6). Pure + testable. All distance args/returns in km
 * except where noted; callers convert to display units.
 */
export interface StreakRisk {
  atRisk: boolean;
  currentStreak: number;
}

/** A streak is "at risk" if you have one going but haven't moved today. */
export function streakAtRisk(trips: TripSummary[], now = Date.now()): StreakRisk {
  const { current } = currentAndLongestActiveStreak(trips, now);
  const today = new Date(now).toDateString();
  const movedToday = trips.some((t) => new Date(t.startedUtc).toDateString() === today);
  return { atRisk: current >= 2 && !movedToday, currentStreak: current };
}

/** Message when within ~25% of the daily distance goal, or null. */
export function dailyGoalNudge(todayKm: number, goalKm: number): string | null {
  if (goalKm <= 0) return null;
  const remaining = goalKm - todayKm;
  if (remaining <= 0) return 'Daily goal reached — nice! 🎯';
  if (remaining <= goalKm * 0.25) return `Just ${remaining.toFixed(1)} km to your daily goal!`;
  return null;
}

/** Message when within ~15% of the weekly goal, or null. */
export function weeklyGoalNudge(weekKm: number, goalKm: number): string | null {
  if (goalKm <= 0) return null;
  const remaining = goalKm - weekKm;
  if (remaining <= 0) return 'Weekly goal smashed! 💪';
  if (remaining <= goalKm * 0.15) return `${remaining.toFixed(1)} km left to hit your weekly goal.`;
  return null;
}

/** Message when close to the next lifetime distance milestone, or null. */
export function milestoneNudge(lifetimeKm: number, stepKm = 100): string | null {
  if (lifetimeKm <= 0) return null;
  const next = Math.ceil((lifetimeKm + 0.001) / stepKm) * stepKm;
  const remaining = next - lifetimeKm;
  if (remaining <= stepKm * 0.1) return `${remaining.toFixed(1)} km from your ${next} km lifetime milestone!`;
  return null;
}
