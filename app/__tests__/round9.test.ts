import { mergeTrips } from '../src/trip/merge';
import { splitTrip } from '../src/trip/split';
import { fastestForDistanceSec, distancePRs } from '../src/stats/bestSegment';
import { negativeSplit } from '../src/stats/negativeSplit';
import { gradeFactor, gradeAdjustedSpeed } from '../src/stats/gap';
import { smoothAltitudes } from '../src/trip/elevationSmooth';
import { classifyRouteShape } from '../src/stats/routeShape';
import { difficultyScore } from '../src/stats/difficulty';
import { strideLengthM } from '../src/stats/stride';
import { tripToTcx } from '../src/trip/tcx';
import { tripToKml } from '../src/trip/kml';
import { monthlyReport } from '../src/stats/report';
import type { RoutePoint, Trip } from '../src/types';
import type { TripSummary } from '../src/storage/trips';

// ~0.001 deg lat ≈ 111 m
const pt = (t: number, lat: number, lon = 0, speedMps = 10, alt: number | null = null): RoutePoint => ({ t, lat, lon, speedMps, alt });
const trip = (route: RoutePoint[], over: Partial<Trip> = {}): Trip => ({
  id: 't', startedUtc: new Date(route[0]?.t ?? 0).toISOString(), endedUtc: '', durationMs: 0, distanceM: 0,
  maxSpeedMps: 0, avgSpeedMps: 0, elevationGainM: 0, mode: 'run', route, harshEvents: [], smoothnessScore: 100, ...over,
});

describe('merge & split', () => {
  it('merges two trips in time order and recomputes distance', () => {
    const a = trip([pt(0, 0), pt(10000, 0.01)]);
    const b = trip([pt(20000, 0.02), pt(30000, 0.03)]);
    const m = mergeTrips(a, b);
    expect(m.route).toHaveLength(4);
    expect(m.distanceM).toBeGreaterThan(3000);
  });
  it('splits a trip into two valid halves', () => {
    const t = trip([pt(0, 0), pt(1000, 0.01), pt(2000, 0.02), pt(3000, 0.03)]);
    const parts = splitTrip(t, 2);
    expect(parts).not.toBeNull();
    expect(parts![0].route).toHaveLength(3);
    expect(parts![1].route).toHaveLength(2);
    expect(splitTrip(t, 0)).toBeNull();
  });
});

describe('best segment & PRs', () => {
  it('finds the fastest coverage of a distance', () => {
    // 4 points 111m apart, 10s each -> ~11 m/s; fastest 200m ~ 18s
    const route = [pt(0, 0), pt(10000, 0.001), pt(20000, 0.002), pt(30000, 0.003)];
    const sec = fastestForDistanceSec(trip(route), 200);
    expect(sec).not.toBeNull();
    expect(sec!).toBeGreaterThan(0);
    expect(distancePRs(trip(route)).find((p) => p.d === 10000)!.sec).toBeNull(); // too short
  });
});

describe('negative split', () => {
  it('flags a faster second half', () => {
    // first half slow (far apart in time), second half fast
    const route = [pt(0, 0), pt(60000, 0.005), pt(70000, 0.01)];
    const ns = negativeSplit(trip(route));
    expect(ns.negative).toBe(true);
  });
});

describe('grade-adjusted pace', () => {
  it('uphill harder, mild downhill easier', () => {
    expect(gradeFactor(10)).toBeGreaterThan(1);
    expect(gradeFactor(-5)).toBeLessThan(1);
    expect(gradeAdjustedSpeed(3, 10)).toBeGreaterThan(3);
  });
});

describe('elevation smoothing', () => {
  it('reduces a single-point spike', () => {
    const route = [pt(0, 0, 0, 10, 100), pt(1, 0, 0, 10, 200), pt(2, 0, 0, 10, 100)];
    const sm = smoothAltitudes(route, 3);
    expect(sm[1].alt!).toBeLessThan(200);
    expect(sm[1].alt!).toBeGreaterThan(100);
  });
});

describe('route shape', () => {
  it('classifies point-to-point vs return', () => {
    const p2p = trip([pt(0, 0), pt(1, 0.05), pt(2, 0.1)], { distanceM: 11000 });
    expect(classifyRouteShape(p2p)).toBe('point-to-point');
    const back = trip([pt(0, 0), pt(1, 0.01), pt(2, 0)], { distanceM: 2200 });
    expect(classifyRouteShape(back)).toBe('out-and-back');
  });
});

describe('difficulty & stride', () => {
  it('scales difficulty with distance and climb', () => {
    const easy = difficultyScore(trip([], { distanceM: 2000, elevationGainM: 10, avgSpeedMps: 3 }));
    const hard = difficultyScore(trip([], { distanceM: 30000, elevationGainM: 800, avgSpeedMps: 8 }));
    expect(hard).toBeGreaterThan(easy);
  });
  it('estimates stride from speed and cadence', () => {
    expect(strideLengthM(3, 180)).toBeCloseTo(1.0, 1); // 3 m/s at 180 spm -> 1m
    expect(strideLengthM(3, 0)).toBe(0);
  });
});

describe('export formats', () => {
  const t = trip([pt(0, 51.5, -0.1, 10, 12), pt(10000, 51.51, -0.1, 11, 20)], { distanceM: 1100, durationMs: 10000 });
  it('produces valid-looking TCX and KML', () => {
    expect(tripToTcx(t)).toContain('<TrainingCenterDatabase');
    expect(tripToTcx(t)).toContain('<LatitudeDegrees>51.500000');
    expect(tripToKml(t)).toContain('<coordinates>-0.100000,51.500000');
  });
  it('builds a monthly report with a trips table', () => {
    const s: TripSummary = { id: 'a', startedUtc: new Date().toISOString(), durationMs: 600000, distanceM: 5000, maxSpeedMps: 12, avgSpeedMps: 8, elevationGainM: 0, mode: 'vehicle', smoothnessScore: 90 };
    const md = monthlyReport([s], 'kmh');
    expect(md).toContain('# Activity report');
    expect(md).toContain('| Date |');
  });
});
