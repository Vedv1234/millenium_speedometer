import { averagesByMode, activeDayCount, consistencyScore, topTrips, tripsPerWeek } from '../src/stats/aggregate';
import { steadinessIndex, gpsJumpCount } from '../src/stats/quality';
import { paceZones } from '../src/stats/paceZones';
import { averageGradePct } from '../src/stats/grade';
import { routeSimilarity, mostSimilar } from '../src/stats/similarity';
import { smoothSpeedSeries } from '../src/trip/smoothSpeed';
import { etaClock } from '../src/utils/etaClock';
import type { RoutePoint, Trip } from '../src/types';
import type { TripSummary } from '../src/storage/trips';

const pt = (t: number, lat: number, lon = 0, speedMps = 10, alt: number | null = null): RoutePoint => ({ t, lat, lon, speedMps, alt });
const trip = (route: RoutePoint[], over: Partial<Trip> = {}): Trip => ({
  id: 't', startedUtc: '', endedUtc: '', durationMs: 0, distanceM: 0, maxSpeedMps: 0,
  avgSpeedMps: 0, elevationGainM: 0, mode: 'run', route, harshEvents: [], smoothnessScore: 100, ...over,
});
const sum = (over: Partial<TripSummary>): TripSummary => ({
  id: Math.random().toString(36).slice(2), startedUtc: new Date().toISOString(), durationMs: 600000,
  distanceM: 5000, maxSpeedMps: 10, avgSpeedMps: 8, elevationGainM: 0, mode: 'vehicle', smoothnessScore: 90, ...over,
});

describe('aggregate', () => {
  it('averages by mode and counts active days', () => {
    const trips = [sum({ mode: 'run', distanceM: 4000, avgSpeedMps: 3 }), sum({ mode: 'run', distanceM: 6000, avgSpeedMps: 5 }), sum({ mode: 'bike', distanceM: 10000 })];
    const byMode = averagesByMode(trips);
    const run = byMode.find((m) => m.mode === 'run')!;
    expect(run.count).toBe(2);
    expect(run.distanceM).toBe(10000);
    expect(run.avgSpeedMps).toBeCloseTo(4, 5);
  });
  it('consistency 100 when active every recent day', () => {
    const trips = Array.from({ length: 28 }, (_, i) => sum({ startedUtc: new Date(Date.now() - i * 86400000).toISOString() }));
    expect(consistencyScore(trips)).toBe(100);
    expect(activeDayCount(trips)).toBe(28);
  });
  it('topTrips sorts by metric; tripsPerWeek positive', () => {
    const trips = [sum({ distanceM: 1000 }), sum({ distanceM: 9000 }), sum({ distanceM: 5000 })];
    expect(topTrips(trips, 'distanceM', 1)[0].distanceM).toBe(9000);
    expect(tripsPerWeek(trips)).toBeGreaterThan(0);
  });
});

describe('quality', () => {
  it('steady speed scores near 100', () => {
    const steady = trip([pt(0, 0, 0, 10), pt(1000, 0, 0, 10), pt(2000, 0, 0, 10)]);
    expect(steadinessIndex(steady)).toBeGreaterThan(90);
  });
  it('detects an impossible GPS jump', () => {
    // ~111km in 1s between fixes -> jump
    const t = trip([pt(0, 0), pt(1000, 1)]);
    expect(gpsJumpCount(t)).toBe(1);
  });
});

describe('pace zones + grade + smoothing + eta', () => {
  it('buckets pedestrian time by pace', () => {
    const t = trip([pt(0, 0, 0, 1.5), pt(10000, 0, 0, 1.5), pt(20000, 0, 0, 4)]);
    const z = paceZones(t);
    expect(z.find((x) => x.label === 'easy')!.seconds).toBeGreaterThan(0);
  });
  it('average grade from altitude over distance', () => {
    const t = trip([pt(0, 0, 0, 5, 0), pt(1, 0.001, 0, 5, 20)]); // ~111m, +20m
    expect(averageGradePct(t)).toBeGreaterThan(10);
  });
  it('smooths a spike', () => {
    const out = smoothSpeedSeries([pt(0, 0, 0, 0), pt(1, 0, 0, 30), pt(2, 0, 0, 0)], 3);
    expect(out[1]).toBeLessThan(30);
  });
  it('formats an arrival clock', () => {
    const base = new Date('2026-06-15T10:00:00').getTime();
    expect(etaClock(1800, base)).toBe('10:30');
    expect(etaClock(null)).toBe('—');
  });
});

describe('similarity', () => {
  it('scores identical routes high and distant routes low', () => {
    const a = trip([pt(0, 51.5, -0.1), pt(1, 51.51, -0.1)], { distanceM: 1100 });
    const b = trip([pt(0, 51.5001, -0.1), pt(1, 51.5101, -0.1)], { distanceM: 1120, id: 'b' });
    const c = trip([pt(0, 40, -70), pt(1, 40.1, -70)], { distanceM: 11000, id: 'c' });
    expect(routeSimilarity(a, b)).toBeGreaterThan(0.6);
    expect(routeSimilarity(a, c)).toBeLessThan(0.3);
    expect(mostSimilar(a, [b, c])!.trip.id).toBe('b');
  });
});
