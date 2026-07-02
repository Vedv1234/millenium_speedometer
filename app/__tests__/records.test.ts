import { personalBests, isTopSpeedRecord, distanceToday, dailyGoalProgress, goalStreak } from '../src/stats/records';
import type { TripSummary } from '../src/storage/trips';

function trip(over: Partial<TripSummary>): TripSummary {
  return {
    id: Math.random().toString(36).slice(2),
    startedUtc: new Date().toISOString(),
    durationMs: 600000,
    distanceM: 5000,
    maxSpeedMps: 10,
    avgSpeedMps: 8,
    elevationGainM: 0,
    mode: 'vehicle',
    smoothnessScore: 90,
    ...over,
  };
}

describe('personal bests + goals', () => {
  it('computes maxima across trips', () => {
    const pb = personalBests([trip({ maxSpeedMps: 12, distanceM: 4000 }), trip({ maxSpeedMps: 30, distanceM: 20000 })]);
    expect(pb.topSpeedMps).toBe(30);
    expect(pb.longestDistanceM).toBe(20000);
  });

  it('detects a new top-speed record vs others', () => {
    const a = trip({ id: 'a', maxSpeedMps: 40 });
    const others = [trip({ id: 'b', maxSpeedMps: 25 }), a];
    expect(isTopSpeedRecord(a, others)).toBe(true);
    expect(isTopSpeedRecord(trip({ id: 'c', maxSpeedMps: 10 }), others)).toBe(false);
  });

  it('sums today distance and goal progress', () => {
    const now = Date.UTC(2026, 0, 15, 12, 0, 0);
    const today = new Date(now);
    today.setHours(9, 0, 0, 0);
    const trips = [trip({ startedUtc: today.toISOString(), distanceM: 6000 })];
    expect(distanceToday(trips, now)).toBe(6000);
    expect(dailyGoalProgress(trips, 10, now)).toBeCloseTo(0.6, 5);
    expect(dailyGoalProgress(trips, 0, now)).toBe(0); // goal off
  });

  it('counts a consecutive-day goal streak', () => {
    const mk = (daysAgo: number) => {
      const d = new Date();
      d.setHours(10, 0, 0, 0);
      d.setDate(d.getDate() - daysAgo);
      return trip({ startedUtc: d.toISOString(), distanceM: 12000 });
    };
    // met goal today, yesterday, 2 days ago -> streak 3 (goal 10km)
    const trips = [mk(0), mk(1), mk(2)];
    expect(goalStreak(trips, 10)).toBe(3);
  });
});
