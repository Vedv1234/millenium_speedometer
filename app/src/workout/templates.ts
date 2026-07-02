import { buildIntervalWorkout, workoutTotals, WorkoutSegment, WorkoutTotals } from './builder';

/**
 * Named, reusable interval-workout templates (features 1–6). Pure + testable.
 * A template is the parameter set; templateToWorkout expands it via the round-28 builder.
 */
export interface WorkoutTemplate {
  id: string;
  name: string;
  warmupSec: number;
  reps: number;
  hardSec: number;
  easySec: number;
  cooldownSec: number;
}

export function templateToWorkout(t: WorkoutTemplate): WorkoutSegment[] {
  return buildIntervalWorkout(t.warmupSec, t.reps, t.hardSec, t.easySec, t.cooldownSec);
}

export function templateTotals(t: WorkoutTemplate): WorkoutTotals {
  return workoutTotals(templateToWorkout(t));
}

function fmt(sec: number): string {
  return `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`;
}

/** Compact label like "4×(2:00/1:00)". */
export function templateLabel(t: WorkoutTemplate): string {
  return `${t.reps}×(${fmt(t.hardSec)}/${fmt(t.easySec)})`;
}

/**
 * Estimate the total distance (km) of a template given typical hard/easy paces (m/s).
 * Warmup/cooldown are treated at the easy pace.
 */
export function estimateTemplateDistanceKm(t: WorkoutTemplate, hardMps: number, easyMps: number): number {
  const hardM = t.reps * t.hardSec * Math.max(0, hardMps);
  const easyM = (t.reps * t.easySec + t.warmupSec + t.cooldownSec) * Math.max(0, easyMps);
  return +((hardM + easyM) / 1000).toFixed(2);
}

/** Built-in starter templates (feature 6). */
export function presetTemplates(): Omit<WorkoutTemplate, 'id'>[] {
  return [
    { name: 'Tabata', warmupSec: 300, reps: 8, hardSec: 20, easySec: 10, cooldownSec: 300 },
    { name: '4×4 VO₂', warmupSec: 600, reps: 4, hardSec: 240, easySec: 180, cooldownSec: 300 },
    { name: '6×400', warmupSec: 600, reps: 6, hardSec: 90, easySec: 90, cooldownSec: 300 },
    { name: '10×1 min', warmupSec: 600, reps: 10, hardSec: 60, easySec: 60, cooldownSec: 300 },
  ];
}
