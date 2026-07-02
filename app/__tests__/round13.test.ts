import { averagePowerW, powerToWeightWkg, normalizedPowerW, caloriesFromPowerKcal } from '../src/stats/power';
import { speedStdDevMps, recordingGaps, dataCompletenessScore } from '../src/stats/quality2';
import { resampleByTime } from '../src/trip/resample';
import { altitudeStats } from '../src/stats/altitude';
import { bearingHistogram } from '../src/stats/direction';
import { peakAcceleration, longestStopSec } from '../src/stats/dynamics';
import { speedQuartiles } from '../src/stats/percentiles';
import type { RoutePoint, Trip } from '../src/types';

const pt = (t: number, lat: number, lon = 0, speedMps = 10, alt: number | null = null): RoutePoint => ({ t, lat, lon, speedMps, alt });
const trip = (route: RoutePoint[], over: Partial<Trip> = {}): Trip => ({
  id: 't', startedUtc: '', endedUtc: '', durationMs: 0, distanceM: 0, maxSpeedMps: 0,
  avgSpeedMps: 0, elevationGainM: 0, mode: 'bike', route, harshEvents: [], smoothnessScore: 100, ...over,
});

describe('power', () => {
  const t = trip([pt(0, 0, 0, 5, 0), pt(10000, 0.001, 0, 6, 5), pt(20000, 0.002, 0, 7, 10)]);
  it('avg, normalized, w/kg, kcal all positive', () => {
    expect(averagePowerW(t)).toBeGreaterThan(0);
    expect(normalizedPowerW(t)).toBeGreaterThan(0);
    expect(powerToWeightWkg(t)).toBeGreaterThan(0);
    expect(caloriesFromPowerKcal(t)).toBeGreaterThanOrEqual(0);
  });
});

describe('quality2', () => {
  it('std dev 0 for constant speed; >0 when varying', () => {
    expect(speedStdDevMps(trip([pt(0, 0, 0, 10), pt(1000, 0, 0, 10)]))).toBe(0);
    expect(speedStdDevMps(trip([pt(0, 0, 0, 5), pt(1000, 0, 0, 15)]))).toBeGreaterThan(0);
  });
  it('detects recording gaps', () => {
    const g = recordingGaps(trip([pt(0, 0), pt(1000, 0.001), pt(20000, 0.002)]), 5000);
    expect(g.count).toBe(1);
    expect(g.longestMs).toBe(19000);
  });
  it('completeness rewards speed+alt, no gaps', () => {
    const full = trip([pt(0, 0, 0, 5, 10), pt(1000, 0.001, 0, 5, 11)]);
    expect(dataCompletenessScore(full)).toBeGreaterThan(80);
  });
});

describe('resample', () => {
  it('produces evenly spaced points', () => {
    const out = resampleByTime([pt(0, 0, 0, 0), pt(4000, 0.004, 0, 10)], 1000);
    expect(out.length).toBe(5); // t=0,1000,2000,3000,4000
    expect(out[2].speedMps).toBeCloseTo(5, 1); // midpoint
  });
});

describe('altitude + direction + dynamics + quartiles', () => {
  it('altitude extremes and net', () => {
    const a = altitudeStats(trip([pt(0, 0, 0, 5, 100), pt(1, 0.001, 0, 5, 150), pt(2, 0.002, 0, 5, 120)]));
    expect(a.maxM).toBe(150);
    expect(a.minM).toBe(100);
    expect(a.netM).toBe(20);
  });
  it('bearing histogram sums travelled distance', () => {
    const h = bearingHistogram(trip([pt(0, 0, 0), pt(1, 0.01, 0)])); // heading N
    expect(h.find((x) => x.label === 'N')!.meters).toBeGreaterThan(0);
  });
  it('peak accel and longest stop', () => {
    const t = trip([pt(0, 0, 0, 0), pt(1000, 0, 0, 10), pt(2000, 0, 0, 0), pt(12000, 0, 0, 0)]);
    const pk = peakAcceleration(t);
    expect(pk.maxAccelMps2).toBeGreaterThan(0);
    expect(pk.maxDecelMps2).toBeGreaterThan(0);
    expect(longestStopSec(t)).toBeGreaterThanOrEqual(10);
  });
  it('quartiles ordered', () => {
    const q = speedQuartiles(trip([1, 2, 3, 4, 5, 6, 7, 8].map((s, i) => pt(i * 1000, 0, 0, s))));
    expect(q.q1).toBeLessThanOrEqual(q.median);
    expect(q.median).toBeLessThanOrEqual(q.q3);
  });
});
