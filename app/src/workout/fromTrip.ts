import type { IntervalSummary } from '../stats/intervals';
import type { WorkoutTemplate } from './templates';

/**
 * Turn a trip's auto-detected intervals into a reusable workout template (features 6, 7).
 * Pure + testable.
 */
export function canBuildTemplate(intervals: IntervalSummary): boolean {
  return intervals.reps >= 2 && intervals.avgWorkSec > 0;
}

export function templateFromIntervals(name: string, intervals: IntervalSummary): Omit<WorkoutTemplate, 'id'> {
  return {
    name: name.trim() || 'Saved workout',
    warmupSec: 120,
    reps: intervals.reps,
    hardSec: Math.round(intervals.avgWorkSec),
    easySec: Math.round(intervals.avgRestSec),
    cooldownSec: 120,
  };
}
