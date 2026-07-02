import { evaluateAchievements, earnedBadgeCount } from '../src/stats/achievements';
import { tripInsights } from '../src/stats/insights';
import { yearlyProjection } from '../src/stats/goals';
import { speedRegimeSegments, quarterSplits, timeToPeakSpeedSec } from '../src/stats/segments';
import { corneringIntensity, segmentSmoothness, sufferScore } from '../src/stats/comfort';
import { tripBadges } from '../src/stats/tripBadges';
import { tripToGeoJSON } from '../src/trip/geojsonBuild';
import { weeklySummaryText } from '../src/stats/weeklySummary';
import type { RoutePoint, Trip, HarshEvent } from '../src/types';
import type { TripSummary } from '../src/storage/trips';

const pt = (t: number, lat: number, lon = 0, speedMps = 10, alt: number | null = null): RoutePoint => ({ t, lat, lon, speedMps, alt });
const trip = (route: RoutePoint[], over: Partial<Trip> = {}): Trip => ({
  id: 't', startedUtc: '2026-06-10T08:00:00', endedUtc: '', durationMs: route.length ? route[route.length - 1].t : 0,
  distanceM: 1000, maxSpeedMps: Math.max(0, ...route.map((p) => p.speedMps)), avgSpeedMps: 5,
  elevationGainM: 0, mode: 'bike', route, harshEvents: [], smoothnessScore: 100, ...over,
});
const summary = (startedUtc: string, over: Partial<TripSummary> = {}): TripSummary => ({
  id: startedUtc, startedUtc, durationMs: 1800000, distanceM: 10000, maxSpeedMps: 12,
  avgSpeedMps: 6, elevationGainM: 100, mode: 'bike', smoothnessScore: 100, ...over,
});

describe('achievements', () => {
  it('tiers up with lifetime distance and counts earned badges', () => {
    const trips = Array.from({ length: 12 }, (_, i) => summary(`2026-06-${String(i + 1).padStart(2, '0')}T08:00:00`, { distanceM: 60000 }));
    const badges = evaluateAchievements(trips);
    const dist = badges.find((b) => b.key === 'distance')!;
    expect(dist.value).toBeCloseTo(720, 0); // 12 * 60km
    expect(dist.tier).toBeGreaterThanOrEqual(2); // past 100 and 500
    expect(dist.progress).toBeGreaterThanOrEqual(0);
    expect(earnedBadgeCount(trips)).toBeGreaterThan(0);
  });
  it('unearned badge has tier 0 and progress toward first tier', () => {
    const badges = evaluateAchievements([summary('2026-06-01T08:00:00', { distanceM: 5000 })]);
    const trips = badges.find((b) => b.key === 'trips')!;
    expect(trips.tier).toBe(0);
    expect(trips.earned).toBe(false);
    expect(trips.next).toBe(10);
  });
});

describe('insights', () => {
  it('flags negative split and climbing', () => {
    const route = [pt(0, 0, 0, 4), pt(10000, 0.05, 0, 4), pt(20000, 0.12, 0, 9)];
    const ins = tripInsights(trip(route, { distanceM: 60000, elevationGainM: 1200 }));
    expect(ins.join(' ')).toMatch(/climb/i);
    expect(ins.length).toBeGreaterThan(0);
  });
  it('always returns at least one line', () => {
    expect(tripInsights(trip([pt(0, 0), pt(1000, 0.001)])).length).toBeGreaterThan(0);
  });
});

describe('yearly projection', () => {
  it('projects distance to year end and computes daily target', () => {
    const now = new Date('2026-07-02T00:00:00').getTime(); // ~half the year (day 183)
    const yp = yearlyProjection([summary('2026-03-01T08:00:00', { distanceM: 1000000 })], 2000, now);
    expect(yp.soFarKm).toBe(1000);
    expect(yp.projectedKm).toBeGreaterThan(1500);
    expect(yp.remainingKm).toBe(1000);
    expect(yp.dailyTargetKm).toBeGreaterThan(0);
  });
});

describe('segments', () => {
  it('splits time into regimes', () => {
    const t = trip([pt(0, 0, 0, 0), pt(1000, 0, 0, 5), pt(2000, 0, 0, 5), pt(3000, 0, 0, 1)]);
    const rs = speedRegimeSegments(t);
    expect(rs).toHaveLength(4);
    expect(rs.reduce((a, b) => a + b.fraction, 0)).toBeCloseTo(1, 1);
  });
  it('quarter splits returns four values', () => {
    const t = trip(Array.from({ length: 8 }, (_, i) => pt(i * 1000, 0, 0, i + 1)));
    const q = quarterSplits(t);
    expect(q).toHaveLength(4);
    expect(q[3]).toBeGreaterThan(q[0]); // accelerating ride
  });
  it('time to peak speed', () => {
    const t = trip([pt(0, 0, 0, 2), pt(5000, 0, 0, 10), pt(10000, 0, 0, 4)]);
    expect(timeToPeakSpeedSec(t)).toBe(5);
  });
});

describe('comfort', () => {
  it('cornering intensity rises with harsh corners', () => {
    const corners: HarshEvent[] = [{ t: 1, kind: 'corner', magnitude: 6 }, { t: 2, kind: 'corner', magnitude: 6 }];
    expect(corneringIntensity(trip([], { harshEvents: corners, distanceM: 1000 }))).toBeGreaterThan(0);
    expect(corneringIntensity(trip([], { harshEvents: [], distanceM: 1000 }))).toBe(0);
  });
  it('segment smoothness scores each km', () => {
    const route = Array.from({ length: 30 }, (_, i) => pt(i * 1000, i * 0.01, 0, 10));
    const ss = segmentSmoothness(trip(route), 1000);
    expect(ss.length).toBeGreaterThan(0);
    expect(ss[0].smoothness).toBeGreaterThanOrEqual(0);
  });
  it('suffer score scales with duration & climb', () => {
    const easy = trip([], { durationMs: 600000, elevationGainM: 0, avgSpeedMps: 5, maxSpeedMps: 6 });
    const hard = trip([], { durationMs: 7200000, elevationGainM: 1500, avgSpeedMps: 5, maxSpeedMps: 6 });
    expect(sufferScore(hard)).toBeGreaterThan(sufferScore(easy));
  });
});

describe('tripBadges & exports', () => {
  it('flags all-time bests vs others', () => {
    const others = [summary('a', { distanceM: 5000, maxSpeedMps: 8 }), summary('b', { distanceM: 8000, maxSpeedMps: 9 })];
    const t = summary('c', { distanceM: 20000, maxSpeedMps: 15 });
    const recs = tripBadges(t, [...others, t]);
    expect(recs.distance).toBe(true);
    expect(recs.topSpeed).toBe(true);
    expect(recs.labels.length).toBeGreaterThanOrEqual(2);
  });
  it('produces valid GeoJSON with a LineString', () => {
    const t = trip([pt(0, 1.5, 2.5, 10, 100), pt(1000, 1.6, 2.6, 10, 110)]);
    const gj = JSON.parse(tripToGeoJSON(t));
    expect(gj.type).toBe('FeatureCollection');
    expect(gj.features[0].geometry.type).toBe('LineString');
    expect(gj.features[0].geometry.coordinates[0]).toEqual([2.5, 1.5, 100]);
  });
  it('weekly summary lists trips in the window', () => {
    const now = new Date('2026-06-15T12:00:00').getTime();
    const txt = weeklySummaryText([summary('2026-06-14T08:00:00', { distanceM: 20000 })], 'kmh', now);
    expect(txt).toMatch(/trip/i);
    expect(weeklySummaryText([], 'kmh', now)).toMatch(/No trips/i);
  });
});
