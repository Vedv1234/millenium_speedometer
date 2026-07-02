import { periodStart, goalMetricValue, goalProgress, goalOnTrack, summarizeGoals, CustomGoal } from '../src/goals/progress';
import type { TripSummary } from '../src/storage/trips';

const summary = (id: string, over: Partial<TripSummary> = {}): TripSummary => ({
  id, startedUtc: '2026-06-10T08:00:00', durationMs: 1800000, distanceM: 10000, maxSpeedMps: 12,
  avgSpeedMps: 6, elevationGainM: 100, mode: 'run', smoothnessScore: 100, ...over,
});
const goal = (over: Partial<CustomGoal> = {}): CustomGoal => ({ id: 'g', name: 'Goal', metric: 'distance', period: 'week', target: 50, ...over });

describe('periodStart', () => {
  it('anchors week to Monday and month/year to the 1st', () => {
    const now = new Date('2026-06-17T12:00:00').getTime(); // Wednesday
    expect(new Date(periodStart('week', now)).getDay()).toBe(1); // Monday
    expect(new Date(periodStart('month', now)).getDate()).toBe(1);
    expect(new Date(periodStart('year', now)).getMonth()).toBe(0);
    expect(periodStart('all', now)).toBe(0);
  });
});

describe('goalMetricValue', () => {
  const now = new Date('2026-06-17T12:00:00').getTime();
  it('sums the right metric in the period', () => {
    const from = periodStart('week', now);
    const trips = [
      summary('a', { startedUtc: '2026-06-16T08:00:00', distanceM: 12000, durationMs: 3600000, elevationGainM: 200 }),
      summary('b', { startedUtc: '2026-06-15T08:00:00', distanceM: 8000 }),
      summary('c', { startedUtc: '2026-06-01T08:00:00', distanceM: 99000 }), // before this week
    ];
    expect(goalMetricValue('distance', trips, from, now)).toBe(20); // 12+8 km
    expect(goalMetricValue('trips', trips, from, now)).toBe(2);
    expect(goalMetricValue('elevation', trips, from, now)).toBe(200 + 100); // a:200, b default 100
  });
});

describe('goalProgress', () => {
  const now = new Date('2026-06-17T12:00:00').getTime();
  it('computes fraction, remaining and done', () => {
    const trips = [summary('a', { startedUtc: '2026-06-16T08:00:00', distanceM: 30000 })];
    const p = goalProgress(goal({ target: 50 }), trips, now);
    expect(p.current).toBe(30);
    expect(p.fraction).toBe(0.6);
    expect(p.remaining).toBe(20);
    expect(p.done).toBe(false);
    const done = goalProgress(goal({ target: 25 }), trips, now);
    expect(done.done).toBe(true);
  });
});

describe('goalOnTrack & summary', () => {
  it('on track when progress >= elapsed fraction; all-goals always on track', () => {
    // Wednesday noon ≈ 37% through the week; 40% of target done → on track
    const now = new Date('2026-06-17T12:00:00').getTime();
    const trips = [summary('a', { startedUtc: '2026-06-16T08:00:00', distanceM: 20000 })];
    expect(goalOnTrack(goal({ target: 50, period: 'week' }), trips, now)).toBe(true);
    expect(goalOnTrack(goal({ target: 1000, period: 'week' }), trips, now)).toBe(false);
    expect(goalOnTrack(goal({ period: 'all', target: 1000 }), trips, now)).toBe(true);
  });
  it('summarizes met goals', () => {
    const now = new Date('2026-06-17T12:00:00').getTime();
    const trips = [summary('a', { startedUtc: '2026-06-16T08:00:00', distanceM: 60000 })];
    const s = summarizeGoals([goal({ target: 50 }), goal({ id: 'g2', target: 100 })], trips, now);
    expect(s.total).toBe(2);
    expect(s.done).toBe(1);
  });
});
