import { powerCurve, estimateFTP } from '../src/stats/power';
import { splitConsistency, fastestSlowestSplit } from '../src/stats/splitsAnalysis';
import { speedBandTime } from '../src/stats/speedBands';
import { harshRatePerKm, fatigueIndex, distanceWeightedAvgSpeed, vo2maxEstimate } from '../src/stats/effort2';
import { kineticEnergyPeakKJ, averageDecelBeforeStops, medianStopDurationSec } from '../src/stats/dynamics2';
import type { RoutePoint, Trip, HarshEvent } from '../src/types';

const pt = (t: number, lat: number, lon = 0, speedMps = 10, alt: number | null = null): RoutePoint => ({ t, lat, lon, speedMps, alt });
const trip = (route: RoutePoint[], over: Partial<Trip> = {}): Trip => ({
  id: 't', startedUtc: '', endedUtc: '', durationMs: 0, distanceM: 0, maxSpeedMps: 0,
  avgSpeedMps: 0, elevationGainM: 0, mode: 'bike', route, harshEvents: [], smoothnessScore: 100, ...over,
});

describe('power curve & ftp', () => {
  const t = trip(Array.from({ length: 20 }, (_, i) => pt(i * 5000, i * 0.001, 0, 6 + (i % 3))));
  it('returns watts per requested duration', () => {
    const pc = powerCurve(t, [5, 60]);
    expect(pc).toHaveLength(2);
    expect(pc[0].watts).toBeGreaterThanOrEqual(0);
    expect(estimateFTP(t)).toBeGreaterThanOrEqual(0);
  });
});

describe('splits analysis', () => {
  it('reports consistency and extremes when splits exist', () => {
    const route = [pt(0, 0), pt(300000, 0.03), pt(600000, 0.06)]; // ~6.6km
    const t = trip(route);
    expect(splitConsistency(t, 1000)).toBeGreaterThanOrEqual(0);
    const fs = fastestSlowestSplit(t, 1000);
    expect(fs.fastestIndex).not.toBeNull();
  });
});

describe('speed bands', () => {
  it('classifies urban/rural/highway time', () => {
    const t = trip([pt(0, 0, 0, 10), pt(10000, 0, 0, 10), pt(20000, 0, 0, 28), pt(30000, 0, 0, 28)]); // urban then highway
    const b = speedBandTime(t);
    expect(b.urbanMs).toBeGreaterThan(0); // ~36 km/h segment
    expect(b.highwayMs).toBeGreaterThan(0); // ~100 km/h segment

  });
});

describe('effort2', () => {
  it('harsh rate per km', () => {
    const harsh: HarshEvent[] = [{ t: 1, kind: 'brake', magnitude: 4 }, { t: 2, kind: 'accel', magnitude: 4 }];
    expect(harshRatePerKm(trip([], { harshEvents: harsh, distanceM: 2000 }))).toBeCloseTo(1, 1);
  });
  it('fatigue positive when slowing down', () => {
    const route = [10, 10, 10, 5, 5, 5].map((s, i) => pt(i * 1000, 0, 0, s));
    expect(fatigueIndex(trip(route))).toBeGreaterThan(0);
  });
  it('distance-weighted avg and vo2 (run only)', () => {
    const t = trip([pt(0, 0, 0, 4), pt(1000, 0.001, 0, 6)]);
    expect(distanceWeightedAvgSpeed(t)).toBeGreaterThan(0);
    expect(vo2maxEstimate(trip([pt(0, 0, 0, 5)], { mode: 'run', maxSpeedMps: 5 }))).toBeGreaterThan(0);
    expect(vo2maxEstimate(trip([], { mode: 'vehicle', maxSpeedMps: 30 }))).toBe(0);
  });
});

describe('dynamics2', () => {
  it('kinetic energy peak scales with vmax', () => {
    expect(kineticEnergyPeakKJ(trip([pt(0, 0, 0, 20)]), 80)).toBeGreaterThan(kineticEnergyPeakKJ(trip([pt(0, 0, 0, 10)]), 80));
  });
  it('decel before stops and median stop duration', () => {
    const t = trip([pt(0, 0, 0, 10), pt(1000, 0, 0, 0), pt(11000, 0, 0, 0), pt(12000, 0, 0, 8)]);
    expect(averageDecelBeforeStops(t)).toBeGreaterThan(0);
    expect(medianStopDurationSec(t)).toBeGreaterThanOrEqual(10);
  });
});
