import { challengeProgress, suggestChallenges } from '../src/stats/challenges';
import { goalCompletionDate } from '../src/stats/goalForecast';
import { pacingAdvice, secondHalfTargetMps } from '../src/stats/pacingCoach';
import { distanceBySeason } from '../src/stats/seasonality';
import { crossedMilestones } from '../src/stats/milestoneLog';
import { findDuplicateTrips, estimateStorageBytes, restGaps } from '../src/stats/dataTools';
import type { TripSummary } from '../src/storage/trips';

const summary = (id: string, over: Partial<TripSummary> = {}): TripSummary => ({
  id, startedUtc: '2026-06-10T08:00:00', durationMs: 1800000, distanceM: 10000, maxSpeedMps: 12,
  avgSpeedMps: 6, elevationGainM: 100, mode: 'bike', smoothnessScore: 100, ...over,
});

describe('challenges', () => {
  const now = new Date('2026-06-15T12:00:00').getTime();
  it('tracks weekly distance challenge progress', () => {
    const trips = [summary('a', { startedUtc: '2026-06-14T08:00:00', distanceM: 30000 })];
    const c = challengeProgress(trips, 'distance', 50, now);
    expect(c.current).toBe(30);
    expect(c.fraction).toBeCloseTo(0.6, 1);
    expect(c.done).toBe(false);
  });
  it('suggests three challenges scaled to recent activity', () => {
    const trips = Array.from({ length: 8 }, (_, i) => summary(`t${i}`, { startedUtc: new Date(now - i * 3 * 86400000).toISOString(), distanceM: 20000 }));
    const ch = suggestChallenges(trips, now);
    expect(ch).toHaveLength(3);
    expect(ch.map((c) => c.type)).toEqual(['distance', 'elevation', 'count']);
    ch.forEach((c) => expect(c.target).toBeGreaterThan(0));
  });
});

describe('goal completion forecast', () => {
  const now = new Date('2026-06-15T00:00:00').getTime();
  it('projects a date from daily rate', () => {
    const fc = goalCompletionDate(100, 200, 10, now); // 100 km left at 10 km/day → 10 days
    expect(fc.remainingKm).toBe(100);
    expect(fc.daysToGoal).toBe(10);
    expect(fc.etaDateMs).toBe(now + 10 * 86400000);
  });
  it('handles already-met and stalled cases', () => {
    expect(goalCompletionDate(250, 200, 5, now).alreadyMet).toBe(true);
    expect(goalCompletionDate(100, 200, 0, now).daysToGoal).toBeNull();
  });
});

describe('pacing coach', () => {
  it('flags ahead/behind vs an even schedule', () => {
    // target 10km in 3000s → schedule for 5km is 1500s
    expect(pacingAdvice(5000, 1400, 10000, 3000).status).toBe('ahead');
    expect(pacingAdvice(5000, 1600, 10000, 3000).status).toBe('behind');
    expect(pacingAdvice(5000, 1500, 10000, 3000).status).toBe('onpace');
  });
  it('computes second-half target for a negative split', () => {
    // overall 4 m/s, first half 3.5 → second half must be faster than 4
    const need = secondHalfTargetMps(3.5, 4);
    expect(need).toBeGreaterThan(4);
    expect(secondHalfTargetMps(2, 4)).toBe(0); // first half too slow → impossible
  });
});

describe('seasonality', () => {
  it('buckets distance into seasons', () => {
    const trips = [
      summary('w', { startedUtc: '2026-01-10T08:00:00', distanceM: 5000 }), // winter
      summary('s', { startedUtc: '2026-07-10T08:00:00', distanceM: 8000 }), // summer
    ];
    const s = distanceBySeason(trips);
    expect(s.find((x) => x.season === 'Winter')!.distanceM).toBe(5000);
    expect(s.find((x) => x.season === 'Summer')!.distanceM).toBe(8000);
  });
});

describe('milestone log', () => {
  it('records lifetime distance crossings in order', () => {
    const trips = [
      summary('1', { startedUtc: '2026-06-01T08:00:00', distanceM: 60000 }),
      summary('2', { startedUtc: '2026-06-05T08:00:00', distanceM: 60000 }), // cum 120 → crosses 100
      summary('3', { startedUtc: '2026-06-10T08:00:00', distanceM: 90000 }), // cum 210 → crosses 200
    ];
    const log = crossedMilestones(trips, 100);
    expect(log[0].km).toBe(200); // most recent first
    expect(new Date(log[0].date).getDate()).toBe(10);
    expect(log.some((m) => m.km === 100)).toBe(true);
  });
});

describe('data tools', () => {
  it('finds near-duplicate trips', () => {
    const trips = [
      summary('a', { startedUtc: '2026-06-10T08:00:00', distanceM: 10000 }),
      summary('b', { startedUtc: '2026-06-10T08:00:30', distanceM: 10100 }), // 30s apart, ~1% diff
      summary('c', { startedUtc: '2026-06-12T08:00:00', distanceM: 50000 }),
    ];
    const d = findDuplicateTrips(trips);
    expect(d).toHaveLength(1);
    expect([d[0].a, d[0].b].sort()).toEqual(['a', 'b']);
  });
  it('estimates storage and rest gaps', () => {
    const trips = [
      summary('1', { startedUtc: '2026-05-01T08:00:00' }),
      summary('2', { startedUtc: '2026-05-20T08:00:00' }),
    ];
    expect(estimateStorageBytes(trips)).toBeGreaterThan(0);
    const g = restGaps(trips, new Date('2026-05-21T00:00:00').getTime());
    expect(g.longestGapDays).toBe(19);
    expect(g.restDaysLast30).toBeGreaterThan(0);
  });
});
