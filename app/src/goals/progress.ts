import type { TripSummary } from '../storage/trips';

/**
 * Custom-goal progress engine (features 1–6). All pure + testable.
 */
export type GoalMetric = 'distance' | 'duration' | 'elevation' | 'trips';
export type GoalPeriod = 'week' | 'month' | 'year' | 'all';

export interface CustomGoal {
  id: string;
  name: string;
  metric: GoalMetric;
  period: GoalPeriod;
  target: number; // km / minutes / metres / count depending on metric
}

/** Start-of-period timestamp (Monday-anchored weeks). */
export function periodStart(period: GoalPeriod, now = Date.now()): number {
  const d = new Date(now);
  if (period === 'all') return 0;
  if (period === 'year') return new Date(d.getFullYear(), 0, 1).getTime();
  if (period === 'month') return new Date(d.getFullYear(), d.getMonth(), 1).getTime();
  // week (Monday)
  const day = (d.getDay() + 6) % 7;
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() - day).getTime();
}

/** The metric's accumulated value within [fromMs, now] in target units. */
export function goalMetricValue(metric: GoalMetric, trips: TripSummary[], fromMs: number, now = Date.now()): number {
  let v = 0;
  for (const t of trips) {
    const ts = new Date(t.startedUtc).getTime();
    if (isNaN(ts) || ts < fromMs || ts > now) continue;
    switch (metric) {
      case 'distance': v += t.distanceM / 1000; break;
      case 'duration': v += t.durationMs / 60000; break;
      case 'elevation': v += t.elevationGainM; break;
      case 'trips': v += 1; break;
    }
  }
  return +v.toFixed(1);
}

export interface GoalProgress {
  current: number;
  target: number;
  fraction: number; // 0..1
  remaining: number;
  done: boolean;
}

export function goalProgress(goal: CustomGoal, trips: TripSummary[], now = Date.now()): GoalProgress {
  const current = goalMetricValue(goal.metric, trips, periodStart(goal.period, now), now);
  const fraction = goal.target > 0 ? Math.min(1, current / goal.target) : 0;
  return {
    current,
    target: goal.target,
    fraction: +fraction.toFixed(3),
    remaining: +Math.max(0, goal.target - current).toFixed(1),
    done: current >= goal.target && goal.target > 0,
  };
}

/**
 * Whether a time-boxed goal is on pace: compares progress fraction to the fraction of
 * the period elapsed. "all" goals are always considered on track.
 */
export function goalOnTrack(goal: CustomGoal, trips: TripSummary[], now = Date.now()): boolean {
  if (goal.period === 'all') return true;
  const start = periodStart(goal.period, now);
  const end = periodStart(goal.period, now) + periodLengthMs(goal.period, now);
  const elapsedFrac = end > start ? (now - start) / (end - start) : 1;
  return goalProgress(goal, trips, now).fraction >= elapsedFrac - 0.001;
}

function periodLengthMs(period: GoalPeriod, now: number): number {
  const d = new Date(now);
  if (period === 'week') return 7 * 86400000;
  if (period === 'month') return new Date(d.getFullYear(), d.getMonth() + 1, 1).getTime() - new Date(d.getFullYear(), d.getMonth(), 1).getTime();
  if (period === 'year') return new Date(d.getFullYear() + 1, 0, 1).getTime() - new Date(d.getFullYear(), 0, 1).getTime();
  return Infinity;
}

export interface GoalsSummary {
  total: number;
  done: number;
}

export function summarizeGoals(goals: CustomGoal[], trips: TripSummary[], now = Date.now()): GoalsSummary {
  let done = 0;
  for (const g of goals) if (goalProgress(g, trips, now).done) done += 1;
  return { total: goals.length, done };
}
