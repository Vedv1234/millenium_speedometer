import { dailyLoadSeries, weeklyLoadSeries, acuteChronicLoad, acwr, acwrZone, hardDaysThisWeek, daysSinceLastHard, readinessScore, readinessAdvice } from '../src/load/readiness';
import type { TripSummary } from '../src/storage/trips';

const summary = (id: string, over: Partial<TripSummary> = {}): TripSummary => ({
  id, startedUtc: '2026-06-10T08:00:00', durationMs: 1800000, distanceM: 10000, maxSpeedMps: 12,
  avgSpeedMps: 6, elevationGainM: 0, mode: 'run', smoothnessScore: 100, ...over,
});
const now = new Date('2026-06-30T12:00:00').getTime();
const daysAgo = (n: number) => new Date(now - n * 86400000).toISOString();

describe('load series', () => {
  it('daily series places today last', () => {
    const trips = [summary('a', { startedUtc: daysAgo(0) }), summary('b', { startedUtc: daysAgo(13) })];
    const d = dailyLoadSeries(trips, 14, now);
    expect(d).toHaveLength(14);
    expect(d[13]).toBeGreaterThan(0);
    expect(d[0]).toBeGreaterThan(0);
  });
  it('weekly series buckets by week', () => {
    const w = weeklyLoadSeries([summary('a', { startedUtc: daysAgo(0) })], 6, now);
    expect(w).toHaveLength(6);
    expect(w[5]).toBeGreaterThan(0);
  });
});

describe('ACWR', () => {
  it('ratio and zones', () => {
    // steady daily training → ACWR near 1 (optimal)
    const steady = Array.from({ length: 28 }, (_, i) => summary(`s${i}`, { startedUtc: daysAgo(i), durationMs: 1800000, avgSpeedMps: 6 }));
    const r = acwr(steady, now);
    expect(r).toBeGreaterThan(0.7);
    expect(r).toBeLessThan(1.4);
    expect(acwrZone(r)).toMatch(/optimal|detraining|caution/);
    expect(acwrZone(0)).toBe('none');
    expect(acwrZone(2)).toBe('high-risk');
  });
  it('a recent spike pushes ACWR up', () => {
    const trips = [
      ...Array.from({ length: 7 }, (_, i) => summary(`hot${i}`, { startedUtc: daysAgo(i), durationMs: 7200000, avgSpeedMps: 10 })),
      summary('old', { startedUtc: daysAgo(20), durationMs: 600000, avgSpeedMps: 3 }),
    ];
    expect(acwr(trips, now)).toBeGreaterThan(1.3);
    const ac = acuteChronicLoad(trips, now);
    expect(ac.acute).toBeGreaterThan(ac.chronic);
  });
});

describe('readiness', () => {
  it('hard-day counting and recency', () => {
    const trips = [
      summary('h1', { startedUtc: daysAgo(1), rpe: 8 }),
      summary('h2', { startedUtc: daysAgo(2), rpe: 9 }),
      summary('easy', { startedUtc: daysAgo(3), rpe: 3 }),
    ];
    expect(hardDaysThisWeek(trips, now)).toBe(2);
    expect(daysSinceLastHard(trips, now)).toBe(1);
    expect(daysSinceLastHard([summary('e', { rpe: 2 })], now)).toBe(Infinity);
  });
  it('score is bounded and advice maps to bands', () => {
    const r = readinessScore([summary('a', { startedUtc: daysAgo(2), rpe: 5 })], now);
    expect(r).toBeGreaterThanOrEqual(0);
    expect(r).toBeLessThanOrEqual(100);
    expect(readinessAdvice(90)).toMatch(/Fresh/);
    expect(readinessAdvice(30)).toMatch(/rest|recovery/i);
  });
});
