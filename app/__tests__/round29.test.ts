import { trimToWindow, cropToMoving, removeGpsSpikes } from '../src/trip/trim';
import { buildManualTrip } from '../src/trip/manual';
import { ghostGap } from '../src/coach/ghost';
import { generateWeeklyPlan } from '../src/coach/weeklyPlan';
import { heartRateZones } from '../src/coach/hrZones';
import type { RoutePoint, Trip } from '../src/types';
import type { TripSummary } from '../src/storage/trips';

const pt = (t: number, lat: number, lon = 0, speedMps = 10): RoutePoint => ({ t, lat, lon, speedMps, alt: null });
const trip = (route: RoutePoint[], over: Partial<Trip> = {}): Trip => ({
  id: 't', startedUtc: new Date(route[0]?.t ?? 0).toISOString(), endedUtc: '', durationMs: route.length ? route[route.length - 1].t - route[0].t : 0,
  distanceM: 1000, maxSpeedMps: 12, avgSpeedMps: 6, elevationGainM: 0, mode: 'run', route,
  harshEvents: [], smoothnessScore: 100, name: 'Test', tags: ['x'], ...over,
});
const summary = (id: string, over: Partial<TripSummary> = {}): TripSummary => ({
  id, startedUtc: '2026-06-10T08:00:00', durationMs: 1800000, distanceM: 10000, maxSpeedMps: 12,
  avgSpeedMps: 6, elevationGainM: 0, mode: 'run', smoothnessScore: 100, ...over,
});

describe('trip trim/crop/clean', () => {
  it('crops leading/trailing idle and keeps metadata', () => {
    const route = [pt(0, 0, 0, 0), pt(1000, 0, 0.001, 10), pt(2000, 0, 0.002, 10), pt(3000, 0, 0.002, 0)];
    const cropped = cropToMoving(trip(route));
    expect(cropped.route[0].speedMps).toBeGreaterThan(0.8);
    expect(cropped.route[cropped.route.length - 1].speedMps).toBeGreaterThan(0.8);
    expect(cropped.name).toBe('Test');
  });
  it('trims to a time window', () => {
    const route = [pt(0, 0), pt(1000, 0, 0.001), pt(2000, 0, 0.002), pt(3000, 0, 0.003)];
    const t = trimToWindow(trip(route), 1000, 2000);
    expect(t.route.every((p) => p.t >= 1000 && p.t <= 2000)).toBe(true);
  });
  it('removes an implausible GPS spike', () => {
    // middle point jumps ~11km in 1s → > 60 m/s
    const route = [pt(0, 0, 0), pt(1000, 0.1, 0), pt(2000, 0, 0.001)];
    const cleaned = removeGpsSpikes(trip(route));
    expect(cleaned.route.length).toBe(2);
  });
});

describe('manual trip', () => {
  it('builds a synthetic trip from distance + duration', () => {
    const t = buildManualTrip(5000, 1500000, 'run'); // 5km in 25min
    expect(t.distanceM).toBe(5000);
    expect(t.avgSpeedMps).toBeCloseTo(5000 / 1500, 2);
    expect(t.tags).toContain('manual');
    expect(t.route).toHaveLength(2);
  });
});

describe('ghost racing', () => {
  it('reports ahead/behind vs a steady ghost', () => {
    // ghost at 5 m/s; after 100s ghost is at 500m
    expect(ghostGap(550, 100, 5).ahead).toBe(true);
    expect(ghostGap(450, 100, 5).ahead).toBe(false);
    expect(ghostGap(550, 100, 5).ghostDistanceM).toBe(500);
  });
});

describe('weekly plan', () => {
  it('produces a 7-day plan with rest days and scaled volume', () => {
    const trips = Array.from({ length: 8 }, (_, i) => summary(`t${i}`, { startedUtc: new Date(Date.now() - i * 3 * 86400000).toISOString(), distanceM: 10000 }));
    const plan = generateWeeklyPlan(trips);
    expect(plan).toHaveLength(7);
    expect(plan.filter((p) => p.type === 'rest').length).toBeGreaterThan(0);
    expect(plan.find((p) => p.type === 'long')!.targetKm).toBeGreaterThan(0);
  });
});

describe('heart-rate zones', () => {
  it('computes 5 ascending zones from age', () => {
    const z = heartRateZones(30);
    expect(z).toHaveLength(5);
    expect(z[4].highBpm).toBeGreaterThan(z[0].lowBpm);
    // Karvonen with resting HR shifts the floor up
    const k = heartRateZones(30, 60);
    expect(k[0].lowBpm).toBeGreaterThan(z[0].lowBpm);
  });
});
