import { intensityZones, powerZones, variabilityIndex, intensityFactor, trainingStressScore } from '../src/stats/zones';
import { speedEfficiencyKmPerMJ, paceGrade, epicTier, speedRecoveryAfterStops } from '../src/stats/efficiency';
import { partOfDayStats, currentAndLongestActiveStreak, tripDensity } from '../src/stats/timeAggregate';
import type { RoutePoint, Trip } from '../src/types';
import type { TripSummary } from '../src/storage/trips';

const pt = (t: number, lat: number, lon = 0, speedMps = 10, alt: number | null = null): RoutePoint => ({ t, lat, lon, speedMps, alt });
const trip = (route: RoutePoint[], over: Partial<Trip> = {}): Trip => ({
  id: 't', startedUtc: '', endedUtc: '', durationMs: route.length ? route[route.length - 1].t : 0,
  distanceM: 0, maxSpeedMps: 0, avgSpeedMps: 0, elevationGainM: 0, mode: 'bike', route,
  harshEvents: [], smoothnessScore: 100, ...over,
});

const summary = (startedUtc: string, distanceM = 1000): TripSummary => ({
  id: startedUtc, startedUtc, durationMs: 600000, distanceM, maxSpeedMps: 10,
  avgSpeedMps: 5, elevationGainM: 0, mode: 'bike', smoothnessScore: 100,
});

describe('intensity zones', () => {
  it('partitions trip time across 5 zones summing to total moving time', () => {
    const t = trip([pt(0, 0, 0, 2), pt(10000, 0, 0, 10), pt(20000, 0, 0, 20)]);
    const z = intensityZones(t);
    expect(z).toHaveLength(5);
    const total = z.reduce((a, b) => a + b.seconds, 0);
    expect(total).toBeCloseTo(20, 1);
  });
});

describe('power zones + stress metrics', () => {
  const t = trip(Array.from({ length: 12 }, (_, i) => pt(i * 5000, i * 0.001, 0, 6 + (i % 4))));
  it('power zones empty when ftp is 0', () => {
    expect(powerZones(t, 0).every((z) => z.seconds === 0)).toBe(true);
  });
  it('power zones populate with an ftp', () => {
    const z = powerZones(t, 200);
    expect(z).toHaveLength(6);
    expect(z.reduce((a, b) => a + b.seconds, 0)).toBeGreaterThan(0);
  });
  it('variability index is positive', () => {
    expect(variabilityIndex(t)).toBeGreaterThan(0);
  });
  it('intensity factor and TSS scale with ftp', () => {
    expect(intensityFactor(t, 0)).toBe(0);
    expect(intensityFactor(t, 150)).toBeGreaterThan(intensityFactor(t, 300));
    expect(trainingStressScore(t, 0)).toBe(0);
    expect(trainingStressScore(t, 150)).toBeGreaterThanOrEqual(0);
  });
});

describe('efficiency & grading', () => {
  it('efficiency is positive for a moving trip', () => {
    const t = trip([pt(0, 0, 0, 8), pt(60000, 0.005, 0, 8)], { distanceM: 555 });
    expect(speedEfficiencyKmPerMJ(t)).toBeGreaterThan(0);
  });
  it('steady trip grades higher than erratic', () => {
    const steady = trip([pt(0, 0, 0, 10), pt(10000, 0, 0, 10), pt(20000, 0, 0, 10)]);
    const erratic = trip([pt(0, 0, 0, 2), pt(10000, 0, 0, 18), pt(20000, 0, 0, 2)]);
    expect(paceGrade(steady) <= paceGrade(erratic)).toBe(true); // 'A' < 'F' lexically
  });
  it('epic tier flags long climby rides', () => {
    expect(epicTier(trip([], { distanceM: 60000, elevationGainM: 1200 }))).toBe('epic');
    expect(epicTier(trip([], { distanceM: 30000, elevationGainM: 500 }))).toBe('big');
    expect(epicTier(trip([], { distanceM: 5000, elevationGainM: 50 }))).toBe('none');
  });
  it('recovery returns >= 0', () => {
    const t = trip([pt(0, 0, 0, 10), pt(1000, 0, 0, 0), pt(2000, 0, 0, 4), pt(3000, 0, 0, 9)]);
    expect(speedRecoveryAfterStops(t)).toBeGreaterThanOrEqual(0);
  });
});

describe('time aggregates', () => {
  it('buckets trips by part of day', () => {
    const trips = [
      summary('2026-06-10T08:00:00', 5000), // morning
      summary('2026-06-10T14:00:00', 3000), // afternoon
      summary('2026-06-10T19:00:00', 2000), // evening
      summary('2026-06-10T23:00:00', 1000), // night
    ];
    const p = partOfDayStats(trips);
    expect(p.find((b) => b.part === 'morning')!.distanceM).toBe(5000);
    expect(p.find((b) => b.part === 'night')!.count).toBe(1);
  });
  it('computes current + longest streak', () => {
    const now = new Date('2026-06-15T12:00:00').getTime();
    const trips = [
      summary('2026-06-15T08:00:00'),
      summary('2026-06-14T08:00:00'),
      summary('2026-06-13T08:00:00'),
      summary('2026-06-01T08:00:00'), // isolated earlier
    ];
    const s = currentAndLongestActiveStreak(trips, now);
    expect(s.current).toBe(3);
    expect(s.longest).toBe(3);
  });
  it('trip density is trips per active day', () => {
    const trips = [
      summary('2026-06-10T08:00:00'),
      summary('2026-06-10T18:00:00'),
      summary('2026-06-11T08:00:00'),
    ];
    expect(tripDensity(trips)).toBeCloseTo(1.5, 2);
  });
});
