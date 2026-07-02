import { isPlannedFulfilled, isPlannedComplete, todaysPlanned, upcomingPlanned, nextPlanned, planAdherence, weeklyPlannedKm, PlannedWorkout } from '../src/plan/scheduled';
import type { TripSummary } from '../src/storage/trips';

const now = new Date('2026-06-17T12:00:00').getTime(); // Wednesday
const dayStart = (offset: number) => { const d = new Date(now); return new Date(d.getFullYear(), d.getMonth(), d.getDate() + offset).getTime(); };
const plan = (over: Partial<PlannedWorkout> = {}): PlannedWorkout => ({ id: 'p', dateMs: dayStart(0), type: 'easy', targetKm: 5, done: false, ...over });
const summary = (id: string, over: Partial<TripSummary> = {}): TripSummary => ({
  id, startedUtc: new Date(now).toISOString(), durationMs: 1800000, distanceM: 6000, maxSpeedMps: 12,
  avgSpeedMps: 6, elevationGainM: 0, mode: 'run', smoothnessScore: 100, ...over,
});

describe('fulfillment', () => {
  it('a same-day trip meeting target fulfills the plan', () => {
    const trips = [summary('a', { distanceM: 6000 })]; // 6km vs 5km target
    expect(isPlannedFulfilled(plan({ targetKm: 5 }), trips)).toBe(true);
    expect(isPlannedFulfilled(plan({ targetKm: 10 }), trips)).toBe(false); // 6 < 9 (90% of 10)
  });
  it('rest days are always fulfilled; manual done counts as complete', () => {
    expect(isPlannedFulfilled(plan({ type: 'rest', targetKm: 0 }), [])).toBe(true);
    expect(isPlannedComplete(plan({ done: true }), [])).toBe(true);
  });
});

describe('scheduling queries', () => {
  const planned = [plan({ id: 'today', dateMs: dayStart(0) }), plan({ id: 'tmrw', dateMs: dayStart(1) }), plan({ id: 'past', dateMs: dayStart(-2) }), plan({ id: 'far', dateMs: dayStart(20) })];
  it('todays / upcoming / next', () => {
    expect(todaysPlanned(planned, now).map((p) => p.id)).toEqual(['today']);
    expect(upcomingPlanned(planned, now, 7).map((p) => p.id)).toEqual(['today', 'tmrw']);
    expect(nextPlanned(planned, now)!.id).toBe('today');
  });
});

describe('adherence & weekly planned', () => {
  it('adherence counts due (<= today) sessions', () => {
    const planned = [plan({ id: 'past', dateMs: dayStart(-2), targetKm: 5 }), plan({ id: 'today', dateMs: dayStart(0), targetKm: 5 }), plan({ id: 'future', dateMs: dayStart(3) })];
    const trips = [summary('a', { startedUtc: new Date(dayStart(0)).toISOString(), distanceM: 6000 })]; // fulfills today
    const adh = planAdherence(planned, trips, now);
    expect(adh.total).toBe(2); // past + today are due
    expect(adh.completed).toBe(1);
    expect(adh.pct).toBe(50);
  });
  it('weekly planned km sums the current week', () => {
    const planned = [plan({ dateMs: dayStart(0), targetKm: 5 }), plan({ dateMs: dayStart(1), targetKm: 8 }), plan({ dateMs: dayStart(20), targetKm: 99 })];
    expect(weeklyPlannedKm(planned, now)).toBe(13);
  });
});
