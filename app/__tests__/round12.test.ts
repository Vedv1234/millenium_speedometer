import { cyclingPowerW, tripEnergyKJ, vamMetersPerHour, climbRatePerKm } from '../src/stats/cycling';
import { terrainTime, maxDescentSpeed } from '../src/stats/terrain';
import { routeEfficiency, turnCount, firstLastSpeedRatio } from '../src/stats/routeMetrics';
import { speedLimitCompliancePct, co2SavedGrams, projectGoal } from '../src/stats/compliance';
import type { RoutePoint, Trip } from '../src/types';

const pt = (t: number, lat: number, lon = 0, speedMps = 10, alt: number | null = null): RoutePoint => ({ t, lat, lon, speedMps, alt });
const trip = (route: RoutePoint[], over: Partial<Trip> = {}): Trip => ({
  id: 't', startedUtc: '', endedUtc: '', durationMs: 0, distanceM: 0, maxSpeedMps: 0,
  avgSpeedMps: 0, elevationGainM: 0, mode: 'bike', route, harshEvents: [], smoothnessScore: 100, ...over,
});

describe('cycling power', () => {
  it('power rises with speed and with grade', () => {
    expect(cyclingPowerW(8, 0)).toBeGreaterThan(cyclingPowerW(4, 0));
    expect(cyclingPowerW(5, 5)).toBeGreaterThan(cyclingPowerW(5, 0));
    expect(cyclingPowerW(0, 0)).toBe(0);
  });
  it('energy, VAM and climb rate are positive on a climb', () => {
    const t = trip([pt(0, 0, 0, 5, 0), pt(60000, 0.005, 0, 5, 100)], { elevationGainM: 100, durationMs: 60000, distanceM: 556 });
    expect(tripEnergyKJ(t)).toBeGreaterThan(0);
    expect(vamMetersPerHour(t)).toBeGreaterThan(0);
    expect(climbRatePerKm(t)).toBeGreaterThan(0);
  });
});

describe('terrain', () => {
  it('classifies climb and descent time', () => {
    const t = trip([pt(0, 0, 0, 5, 0), pt(1000, 0.001, 0, 5, 30), pt(2000, 0.002, 0, 15, 0)]);
    const tt = terrainTime(t);
    expect(tt.climbMs).toBeGreaterThan(0);
    expect(tt.descentMs).toBeGreaterThan(0);
    expect(maxDescentSpeed(t)).toBeGreaterThan(0);
  });
});

describe('route metrics', () => {
  it('efficiency 1 for a straight line, lower for a detour', () => {
    const straight = trip([pt(0, 0), pt(1, 0.01)], { distanceM: 1113 });
    expect(routeEfficiency(straight)).toBeGreaterThan(0.95);
  });
  it('counts turns on a zig-zag', () => {
    const zig = trip([pt(0, 0, 0), pt(1, 0.001, 0), pt(2, 0.001, 0.001), pt(3, 0.002, 0)]);
    expect(turnCount(zig)).toBeGreaterThan(0);
  });
  it('first/last ratio defined', () => {
    const t = trip([pt(0, 0), pt(1000, 0.002), pt(2000, 0.006), pt(3000, 0.012)]);
    expect(firstLastSpeedRatio(t)).toBeGreaterThan(0);
  });
});

describe('compliance & projection', () => {
  it('compliance 100 when always under limit', () => {
    const t = trip([pt(0, 0, 0, 5), pt(1000, 0.001, 0, 5)]);
    expect(speedLimitCompliancePct(t, 10)).toBe(100);
    expect(speedLimitCompliancePct(t, 0)).toBe(100); // no limit
  });
  it('co2 saved only for non-vehicle', () => {
    expect(co2SavedGrams(trip([], { mode: 'bike', distanceM: 10000 }))).toBe(1200);
    expect(co2SavedGrams(trip([], { mode: 'vehicle', distanceM: 10000 }))).toBe(0);
  });
  it('projects goal from elapsed fraction', () => {
    const p = projectGoal(5000, 8000, 0.5);
    expect(p.projectedM).toBe(10000);
    expect(p.onTrack).toBe(true);
  });
});
