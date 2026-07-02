import { nextDailyTime, reminderDue } from '../src/notify/schedule';
import { streakAtRisk, dailyGoalNudge, weeklyGoalNudge, milestoneNudge } from '../src/notify/nudges';
import type { TripSummary } from '../src/storage/trips';

const summary = (id: string, over: Partial<TripSummary> = {}): TripSummary => ({
  id, startedUtc: '2026-06-10T08:00:00', durationMs: 1800000, distanceM: 10000, maxSpeedMps: 12,
  avgSpeedMps: 6, elevationGainM: 0, mode: 'run', smoothnessScore: 100, ...over,
});

describe('nextDailyTime', () => {
  it('returns today if the time is still ahead, else tomorrow', () => {
    const now = new Date('2026-06-15T10:00:00').getTime();
    const t1 = new Date(nextDailyTime(18, 0, now));
    expect(t1.getDate()).toBe(15);
    expect(t1.getHours()).toBe(18);
    const t2 = new Date(nextDailyTime(8, 0, now)); // already past 8am
    expect(t2.getDate()).toBe(16);
  });
});

describe('reminderDue', () => {
  const now = new Date('2026-06-15T19:00:00').getTime();
  it('due when no trip today and past the hour', () => {
    expect(reminderDue([summary('a', { startedUtc: '2026-06-14T08:00:00' })], 18, now)).toBe(true);
  });
  it('not due if already moved today', () => {
    expect(reminderDue([summary('a', { startedUtc: '2026-06-15T08:00:00' })], 18, now)).toBe(false);
  });
  it('not due before the hour', () => {
    const early = new Date('2026-06-15T10:00:00').getTime();
    expect(reminderDue([], 18, early)).toBe(false);
  });
});

describe('streakAtRisk', () => {
  it('flags risk when a streak exists but no trip today', () => {
    const now = new Date('2026-06-15T20:00:00').getTime();
    const trips = [
      summary('a', { startedUtc: new Date(now - 1 * 86400000).toISOString() }),
      summary('b', { startedUtc: new Date(now - 2 * 86400000).toISOString() }),
    ];
    const r = streakAtRisk(trips, now);
    expect(r.atRisk).toBe(true);
    expect(r.currentStreak).toBe(2);
  });
  it('no risk once moved today', () => {
    const now = new Date('2026-06-15T20:00:00').getTime();
    const trips = [
      summary('today', { startedUtc: new Date(now - 3600000).toISOString() }),
      summary('y', { startedUtc: new Date(now - 1 * 86400000).toISOString() }),
    ];
    expect(streakAtRisk(trips, now).atRisk).toBe(false);
  });
});

describe('goal & milestone nudges', () => {
  it('daily nudge near and at goal', () => {
    expect(dailyGoalNudge(9, 10)).toMatch(/1.0 km/);
    expect(dailyGoalNudge(10, 10)).toMatch(/reached/);
    expect(dailyGoalNudge(2, 10)).toBeNull();
    expect(dailyGoalNudge(5, 0)).toBeNull();
  });
  it('weekly nudge near and over goal', () => {
    expect(weeklyGoalNudge(48, 50)).toMatch(/left/);
    expect(weeklyGoalNudge(60, 50)).toMatch(/smashed/);
    expect(weeklyGoalNudge(10, 50)).toBeNull();
  });
  it('milestone nudge when close to the next 100 km', () => {
    expect(milestoneNudge(95, 100)).toMatch(/milestone/);
    expect(milestoneNudge(50, 100)).toBeNull();
  });
});
