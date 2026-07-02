import type { TripSummary } from '../storage/trips';
import { distanceToday } from './records';
import { rollingDistanceM } from './timePatterns';
import { currentAndLongestActiveStreak } from './timeAggregate';
import { levelFromDistance } from './levels';

/**
 * One-shot glanceable summary for the top of the Stats screen (feature 6). Pure + testable.
 */
export interface QuickGlance {
  todayM: number;
  weekM: number;
  currentStreak: number;
  level: number;
  levelTitle: string;
  lifetimeM: number;
}

export function quickGlance(trips: TripSummary[], now = Date.now()): QuickGlance {
  const lifetimeM = trips.reduce((s, t) => s + t.distanceM, 0);
  const { level, title } = levelFromDistance(lifetimeM);
  return {
    todayM: Math.round(distanceToday(trips, now)),
    weekM: Math.round(rollingDistanceM(trips, 7, now)),
    currentStreak: currentAndLongestActiveStreak(trips, now).current,
    level,
    levelTitle: title,
    lifetimeM: Math.round(lifetimeM),
  };
}
