import { isDaytime, solarElevationDeg } from '../src/utils/solar';
import { ecoScore, idleFuelLitres } from '../src/stats/eco';
import { classifyClimb } from '../src/stats/climb';
import { simplifyRoute } from '../src/trip/simplify';
import { computeAutoSplits } from '../src/stats/autoSplits';
import { pacerStatus } from '../src/trip/pacer';
import { suggestGaugeMaxKmh } from '../src/trip/gaugeMax';
import { t } from '../src/i18n/strings';
import type { RoutePoint, Trip, HarshEvent } from '../src/types';

const pt = (lat: number, lon: number, t = 0, speedMps = 0): RoutePoint => ({ t, lat, lon, speedMps, alt: null });
const trip = (over: Partial<Trip>): Trip => ({
  id: 't', startedUtc: '', endedUtc: '', durationMs: 600000, distanceM: 0, maxSpeedMps: 0,
  avgSpeedMps: 0, elevationGainM: 0, mode: 'vehicle', route: [], harshEvents: [], smoothnessScore: 100, ...over,
});

describe('solar', () => {
  it('is daytime near equator at solar noon, night at midnight', () => {
    expect(isDaytime(0, 0, new Date('2026-03-21T12:00:00Z'))).toBe(true);
    expect(isDaytime(0, 0, new Date('2026-03-21T00:00:00Z'))).toBe(false);
    expect(solarElevationDeg(0, 0, new Date('2026-03-21T12:00:00Z'))).toBeGreaterThan(50);
  });
});

describe('eco + idle', () => {
  it('penalises harsh events', () => {
    const harsh: HarshEvent[] = Array.from({ length: 10 }, (_, i) => ({ t: i, kind: 'brake', magnitude: 4 }));
    const clean = ecoScore(trip({ route: [pt(0, 0, 0, 10), pt(0, 0, 1000, 10)] }));
    const rough = ecoScore(trip({ harshEvents: harsh, route: [pt(0, 0, 0, 10), pt(0, 0, 1000, 10)] }));
    expect(rough).toBeLessThan(clean);
  });
  it('estimates idle fuel for vehicle stopped time', () => {
    const route = [pt(0, 0, 0, 0), pt(0, 0, 3_600_000, 0)]; // 1h stopped
    expect(idleFuelLitres(trip({ mode: 'vehicle', route }))).toBeCloseTo(0.6, 1);
    expect(idleFuelLitres(trip({ mode: 'bike', route }))).toBe(0);
  });
});

describe('climb category', () => {
  it('rates a long steep climb higher than a short one', () => {
    expect(classifyClimb(20, 5000)).toBe('none');
    expect(classifyClimb(1000, 10000)).toBe('HC'); // 1000m over 10km, 10% -> huge score
  });
});

describe('simplifyRoute', () => {
  it('drops collinear interior points', () => {
    const line = [pt(0, 0), pt(0, 0.001), pt(0, 0.002), pt(0, 0.003)]; // straight line east
    const out = simplifyRoute(line, 5);
    expect(out.length).toBe(2); // only endpoints kept
  });
});

describe('auto splits', () => {
  it('emits a split per unit distance', () => {
    // ~0.01 deg lat ≈ 1113m; make 3 points ~1km apart in time
    const route = [pt(0, 0, 0), pt(0.01, 0, 600000), pt(0.02, 0, 1200000)];
    const splits = computeAutoSplits(trip({ route }), 1000);
    expect(splits.length).toBeGreaterThanOrEqual(2);
    expect(splits[0].index).toBe(1);
  });
});

describe('pacer + gauge max + i18n', () => {
  it('reports ahead when faster than target', () => {
    const s = pacerStatus(2000, 100000, 10); // 2km in 100s, target 10 m/s -> ghost at 1000m
    expect(s.aheadM).toBeCloseTo(1000, 0);
  });
  it('suggests a gauge max with headroom', () => {
    expect(suggestGaugeMaxKmh(50)).toBe(60);
    expect(suggestGaugeMaxKmh(100)).toBe(120);
  });
  it('translates and falls back to the key', () => {
    expect(t('es', 'tab.speed')).toBe('Velocidad');
    expect(t('en', 'tab.trips')).toBe('Trips');
    expect(t('xx', 'nonexistent.key')).toBe('nonexistent.key');
  });
});
