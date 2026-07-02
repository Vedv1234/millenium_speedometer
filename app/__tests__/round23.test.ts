import { bestEffortsAcrossTrips } from '../src/stats/bestEfforts';
import { gradeSpeedCorrelation } from '../src/stats/correlation';
import { elevationSparkline, speedSparkline } from '../src/stats/profile';
import { speedDeciles } from '../src/stats/deciles';
import { avgSpeedByWeekday, bestWeekday } from '../src/stats/weekdayPerf';
import { levelFromDistance, levelProgress } from '../src/stats/levels';
import { improvementRate } from '../src/stats/improvement';
import { splitTimesAtMarks } from '../src/stats/splitTimes';
import type { RoutePoint, Trip } from '../src/types';
import type { TripSummary } from '../src/storage/trips';

// ~0.001° lon at equator ≈ 111 m
const pt = (t: number, lon: number, speedMps = 10, alt: number | null = null): RoutePoint => ({ t, lat: 0, lon, speedMps, alt });
const trip = (route: RoutePoint[], over: Partial<Trip> = {}): Trip => ({
  id: 't', startedUtc: '2026-06-10T08:00:00', endedUtc: '', durationMs: route.length ? route[route.length - 1].t : 0,
  distanceM: 1000, maxSpeedMps: Math.max(0, ...route.map((p) => p.speedMps)), avgSpeedMps: 5,
  elevationGainM: 0, mode: 'run', route, harshEvents: [], smoothnessScore: 100, ...over,
});
const summary = (id: string, over: Partial<TripSummary> = {}): TripSummary => ({
  id, startedUtc: '2026-06-10T08:00:00', durationMs: 1800000, distanceM: 10000, maxSpeedMps: 12,
  avgSpeedMps: 6, elevationGainM: 0, mode: 'run', smoothnessScore: 100, ...over,
});

describe('best efforts across trips', () => {
  it('takes the fastest time per distance over all routes', () => {
    // ~1.1 km routes; one slower, one faster
    const slow = Array.from({ length: 11 }, (_, i) => pt(i * 20000, i * 0.001)); // 20s per ~111m
    const fast = Array.from({ length: 11 }, (_, i) => pt(i * 10000, i * 0.001)); // 10s per ~111m
    const be = bestEffortsAcrossTrips([slow, fast], [{ m: 1000, label: '1 km' }]);
    expect(be[0].sec).not.toBeNull();
    const beFastOnly = bestEffortsAcrossTrips([fast], [{ m: 1000, label: '1 km' }])[0].sec!;
    expect(be[0].sec).toBeLessThanOrEqual(beFastOnly + 0.001);
  });
  it('returns null when no route is long enough', () => {
    const short = [pt(0, 0), pt(1000, 0.0001)];
    expect(bestEffortsAcrossTrips([short], [{ m: 5000, label: '5 km' }])[0].sec).toBeNull();
  });
});

describe('grade-speed correlation', () => {
  it('negative slope when speed falls on climbs', () => {
    const route = [pt(0, 0, 10, 0), pt(10000, 0.001, 6, 11), pt(20000, 0.002, 3, 22), pt(30000, 0.003, 12, 0)];
    const fit = gradeSpeedCorrelation(trip(route));
    expect(fit.samples).toBeGreaterThanOrEqual(3);
    expect(fit.slopeMpsPerPct).toBeLessThan(0);
    expect(fit.r).toBeLessThanOrEqual(0);
  });
});

describe('sparklines & deciles', () => {
  it('downsamples to at most n points', () => {
    const route = Array.from({ length: 100 }, (_, i) => pt(i * 1000, i * 0.001, 5 + (i % 10), i));
    expect(speedSparkline(trip(route), 24).length).toBeLessThanOrEqual(24);
    expect(elevationSparkline(trip(route), 24).length).toBeLessThanOrEqual(24);
  });
  it('deciles are sorted ascending', () => {
    const route = Array.from({ length: 20 }, (_, i) => pt(i * 1000, i * 0.001, i));
    const d = speedDeciles(trip(route));
    expect(d).toHaveLength(10);
    for (let i = 1; i < d.length; i++) expect(d[i]).toBeGreaterThanOrEqual(d[i - 1]);
  });
});

describe('weekday performance', () => {
  it('averages speed per weekday and finds the best', () => {
    const trips = [
      summary('a', { startedUtc: '2026-06-15T08:00:00', avgSpeedMps: 4 }), // Monday
      summary('b', { startedUtc: '2026-06-16T08:00:00', avgSpeedMps: 8 }), // Tuesday
    ];
    const avgs = avgSpeedByWeekday(trips);
    expect(avgs[1]).toBe(4); // Monday
    expect(avgs[2]).toBe(8); // Tuesday
    expect(bestWeekday(trips)!.name).toBe('Tue');
  });
});

describe('levels', () => {
  it('higher distance yields higher level', () => {
    expect(levelFromDistance(0).level).toBe(1);
    expect(levelFromDistance(2_000_000).level).toBeGreaterThan(levelFromDistance(100_000).level);
  });
  it('progress fraction is within bounds', () => {
    const lp = levelProgress(120_000);
    expect(lp.fraction).toBeGreaterThanOrEqual(0);
    expect(lp.fraction).toBeLessThanOrEqual(1);
    expect(lp.nextLevelKm).toBeGreaterThan(lp.levelStartKm);
  });
});

describe('improvement', () => {
  it('positive when later trips are faster', () => {
    const trips = [
      summary('1', { startedUtc: '2026-06-01T08:00:00', avgSpeedMps: 3 }),
      summary('2', { startedUtc: '2026-06-02T08:00:00', avgSpeedMps: 3 }),
      summary('3', { startedUtc: '2026-06-03T08:00:00', avgSpeedMps: 5 }),
      summary('4', { startedUtc: '2026-06-04T08:00:00', avgSpeedMps: 5 }),
    ];
    expect(improvementRate(trips, 'run').pctChange).toBeGreaterThan(0);
  });
});

describe('split times', () => {
  it('returns cumulative elapsed at each mark', () => {
    // 10 points ~111m apart, 10s each → ~1.1km over 90s
    const route = Array.from({ length: 11 }, (_, i) => pt(i * 10000, i * 0.001, 11));
    const splits = splitTimesAtMarks(trip(route), 500);
    expect(splits.length).toBeGreaterThanOrEqual(1);
    expect(splits[0].markM).toBe(500);
    if (splits.length > 1) expect(splits[1].elapsedSec).toBeGreaterThan(splits[0].elapsedSec);
  });
});
