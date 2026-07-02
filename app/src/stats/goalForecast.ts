/**
 * Project the date a cumulative distance goal will be reached (feature 3). Pure + testable.
 */
export interface GoalForecast {
  remainingKm: number;
  daysToGoal: number | null; // null if not progressing
  etaDateMs: number | null;
  alreadyMet: boolean;
}

export function goalCompletionDate(currentKm: number, goalKm: number, recentDailyKm: number, now = Date.now()): GoalForecast {
  const remainingKm = +Math.max(0, goalKm - currentKm).toFixed(1);
  if (currentKm >= goalKm) return { remainingKm: 0, daysToGoal: 0, etaDateMs: now, alreadyMet: true };
  if (recentDailyKm <= 0) return { remainingKm, daysToGoal: null, etaDateMs: null, alreadyMet: false };
  const days = Math.ceil(remainingKm / recentDailyKm);
  return { remainingKm, daysToGoal: days, etaDateMs: now + days * 86400000, alreadyMet: false };
}
