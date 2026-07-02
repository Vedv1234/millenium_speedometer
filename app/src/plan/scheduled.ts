import type { TripSummary } from '../storage/trips';

/**
 * Planned-workout calendar with adherence + auto-matching to actual trips (features 1–6).
 * All pure + testable.
 */
export type PlannedType = 'easy' | 'long' | 'intervals' | 'rest';
export interface PlannedWorkout {
  id: string;
  dateMs: number; // start-of-day timestamp the session is planned for
  type: PlannedType;
  targetKm: number; // 0 for rest days
  done: boolean; // manually checked off
}

function startOfDay(ms: number): number {
  const d = new Date(ms);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
}
function sameDay(a: number, b: number): boolean {
  return startOfDay(a) === startOfDay(b);
}

/** A same-day trip meets (≥90% of) the planned distance; rest days are always fulfilled. */
export function isPlannedFulfilled(plan: PlannedWorkout, trips: TripSummary[]): boolean {
  if (plan.type === 'rest') return true;
  const dayKm = trips
    .filter((t) => sameDay(new Date(t.startedUtc).getTime(), plan.dateMs))
    .reduce((s, t) => s + t.distanceM / 1000, 0);
  return plan.targetKm > 0 && dayKm >= plan.targetKm * 0.9;
}

/** Complete = manually checked off OR auto-fulfilled by a trip. */
export function isPlannedComplete(plan: PlannedWorkout, trips: TripSummary[]): boolean {
  return plan.done || isPlannedFulfilled(plan, trips);
}

/** Planned sessions scheduled for today. */
export function todaysPlanned(planned: PlannedWorkout[], now = Date.now()): PlannedWorkout[] {
  return planned.filter((p) => sameDay(p.dateMs, now));
}

/** Upcoming sessions in the next `days` days (today→future), soonest first. */
export function upcomingPlanned(planned: PlannedWorkout[], now = Date.now(), days = 7): PlannedWorkout[] {
  const from = startOfDay(now);
  const to = from + days * 86400000;
  return planned.filter((p) => p.dateMs >= from && p.dateMs < to).sort((a, b) => a.dateMs - b.dateMs);
}

/** The soonest future (or today) planned session, or null. */
export function nextPlanned(planned: PlannedWorkout[], now = Date.now()): PlannedWorkout | null {
  const up = upcomingPlanned(planned, now, 3650);
  return up.length ? up[0] : null;
}

export interface Adherence {
  total: number; // due (date <= today) sessions
  completed: number;
  pct: number;
}

/** Adherence over due sessions (scheduled on/before today). */
export function planAdherence(planned: PlannedWorkout[], trips: TripSummary[], now = Date.now()): Adherence {
  const todayStart = startOfDay(now);
  const due = planned.filter((p) => p.dateMs <= todayStart);
  const completed = due.filter((p) => isPlannedComplete(p, trips)).length;
  return { total: due.length, completed, pct: due.length ? Math.round((completed / due.length) * 100) : 0 };
}

/** Total planned distance scheduled within the current (Mon–Sun) week. */
export function weeklyPlannedKm(planned: PlannedWorkout[], now = Date.now()): number {
  const d = new Date(now);
  const day = (d.getDay() + 6) % 7;
  const weekStart = new Date(d.getFullYear(), d.getMonth(), d.getDate() - day).getTime();
  const weekEnd = weekStart + 7 * 86400000;
  return +planned.filter((p) => p.dateMs >= weekStart && p.dateMs < weekEnd).reduce((s, p) => s + p.targetKm, 0).toFixed(1);
}
