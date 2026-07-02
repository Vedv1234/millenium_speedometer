import { sinuosityIndex, maxDistanceFromStartM, displacementRatio } from '../src/stats/geometry';
import { metricPercentile } from '../src/stats/percentile';
import { suggestTags } from '../src/stats/autotag';
import { effortVsBest } from '../src/stats/effortRel';
import { foodEquivalents, co2Equivalents } from '../src/stats/equivalents';
import { trainingMonotony } from '../src/stats/monotony';
import { tripReportCard } from '../src/stats/reportCard';
import { convertDistance, convertSpeed } from '../src/stats/converter';
import { fitnessAge } from '../src/stats/fitnessAge';
import type { RoutePoint, Trip } from '../src/types';
import type { TripSummary } from '../src/storage/trips';

const pt = (t: number, lat: number, lon = 0, speedMps = 10, alt: number | null = null): RoutePoint => ({ t, lat, lon, speedMps, alt });
const trip = (route: RoutePoint[], over: Partial<Trip> = {}): Trip => ({
  id: 't', startedUtc: '2026-06-10T08:00:00', endedUtc: '', durationMs: route.length ? route[route.length - 1].t : 0,
  distanceM: 1000, maxSpeedMps: Math.max(0, ...route.map((p) => p.speedMps)), avgSpeedMps: 5,
  elevationGainM: 0, mode: 'bike', route, harshEvents: [], smoothnessScore: 90, ...over,
});
const summary = (id: string, over: Partial<TripSummary> = {}): TripSummary => ({
  id, startedUtc: '2026-06-10T08:00:00', durationMs: 1800000, distanceM: 10000, maxSpeedMps: 12,
  avgSpeedMps: 6, elevationGainM: 100, mode: 'bike', smoothnessScore: 100, ...over,
});

describe('geometry', () => {
  it('straight line has sinuosity ~1, displacement ~1', () => {
    const t = trip([pt(0, 0, 0), pt(1000, 0, 0.001), pt(2000, 0, 0.002)]);
    expect(sinuosityIndex(t)).toBeCloseTo(1, 1);
    expect(displacementRatio(t)).toBeCloseTo(1, 1);
  });
  it('loop back to start has low displacement ratio', () => {
    const t = trip([pt(0, 0, 0), pt(1000, 0.001, 0), pt(2000, 0.001, 0.001), pt(3000, 0, 0)]);
    expect(displacementRatio(t)).toBeLessThan(0.3);
    expect(maxDistanceFromStartM(t)).toBeGreaterThan(0);
  });
});

describe('percentile', () => {
  it('ranks a metric against the pool', () => {
    const others = [summary('a', { distanceM: 5000 }), summary('b', { distanceM: 8000 }), summary('c', { distanceM: 30000 })];
    const t = summary('t', { distanceM: 20000 });
    expect(metricPercentile(t, [...others, t], 'distanceM')).toBeGreaterThanOrEqual(66);
    expect(metricPercentile(t, [], 'distanceM')).toBe(100);
  });
});

describe('autotag', () => {
  it('suggests long and hilly for a big climby ride', () => {
    const t = trip([pt(0, 0)], { distanceM: 60000, elevationGainM: 1200, durationMs: 7200000 });
    const tags = suggestTags(t);
    expect(tags).toContain('long');
    expect(tags).toContain('hilly');
    expect(tags).toContain('endurance');
  });
});

describe('effort vs best', () => {
  it('expresses this trip as a % of personal best', () => {
    const t = summary('t', { avgSpeedMps: 5, maxSpeedMps: 8 });
    const others = [summary('a', { avgSpeedMps: 10, maxSpeedMps: 16 })];
    const ev = effortVsBest(t, [...others, t]);
    expect(ev.pctOfBestAvg).toBe(50);
    expect(ev.pctOfBestMax).toBe(50);
  });
});

describe('equivalents', () => {
  it('food and co2 equivalents scale', () => {
    expect(foodEquivalents(210).bananas).toBeCloseTo(2, 0);
    expect(foodEquivalents(0).beers).toBe(0);
    expect(co2Equivalents(1700).carKm).toBeCloseTo(10, 0);
    expect(co2Equivalents(80).phoneCharges).toBe(10);
  });
});

describe('training monotony', () => {
  it('uniform daily load gives higher monotony than a single hard day', () => {
    const now = new Date('2026-06-15T12:00:00').getTime();
    const uniform = Array.from({ length: 7 }, (_, i) => summary(`u${i}`, { startedUtc: new Date(now - i * 86400000).toISOString(), durationMs: 1800000, avgSpeedMps: 6 }));
    const spiky = [summary('s', { startedUtc: new Date(now - 86400000).toISOString(), durationMs: 7200000, avgSpeedMps: 10 })];
    const mu = trainingMonotony(uniform, now);
    const ms = trainingMonotony(spiky, now);
    expect(mu.monotony).toBeGreaterThan(ms.monotony);
    expect(mu.weeklyLoad).toBeGreaterThan(0);
  });
});

describe('report card', () => {
  it('grades a trip from sub-scores', () => {
    const t = trip([pt(0, 0, 0, 10), pt(10000, 0, 0, 10), pt(20000, 0, 0, 10)], { smoothnessScore: 100 });
    const c = tripReportCard(t);
    expect(c.parts.length).toBe(6);
    expect(c.overall).toBeGreaterThanOrEqual(0);
    expect(typeof c.grade).toBe('string');
  });
});

describe('converter & fitness age', () => {
  it('converts distance and speed across units', () => {
    const d = convertDistance(1609.344);
    expect(d.mi).toBeCloseTo(1, 2);
    const s = convertSpeed(10);
    expect(s.kmh).toBeCloseTo(36, 1);
    expect(s.knots).toBeCloseTo(19.4, 1);
  });
  it('fitter VO2 reads younger', () => {
    expect(fitnessAge(55, 40)).toBeLessThan(fitnessAge(35, 40));
    expect(fitnessAge(0, 42)).toBe(42);
  });
});
