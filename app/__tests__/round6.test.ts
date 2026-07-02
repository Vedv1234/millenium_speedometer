import { etaTo, formatEta } from '../src/trip/eta';
import { trimRoutePrivacy } from '../src/trip/privacy';
import { MilestoneTracker } from '../src/trip/milestones';
import { overspeedTier } from '../src/trip/overspeedTier';
import { filterByPeriod } from '../src/stats/period';
import { elevationStats } from '../src/stats/tripAnalytics';
import type { RoutePoint, Trip } from '../src/types';
import type { TripSummary } from '../src/storage/trips';

const pt = (lat: number, lon: number, alt: number | null = null): RoutePoint => ({ t: 0, lat, lon, speedMps: 0, alt });

describe('eta', () => {
  it('computes distance, bearing, and eta', () => {
    const e = etaTo(51.5, -0.1, 51.5, -0.099, 10); // ~70m east
    expect(e.distanceM).toBeGreaterThan(50);
    expect(e.bearingDeg).toBeGreaterThan(80);
    expect(e.bearingDeg).toBeLessThan(100); // roughly east
    expect(e.etaSeconds).toBeCloseTo(e.distanceM / 10, 1);
  });
  it('returns null eta when stationary', () => {
    expect(etaTo(0, 0, 0, 1, 0).etaSeconds).toBeNull();
    expect(formatEta(null)).toBe('—');
  });
});

describe('privacy trim', () => {
  it('drops leading/trailing points within the home radius', () => {
    const home = { lat: 51.5, lon: -0.1 };
    const route = [pt(51.5, -0.1), pt(51.5001, -0.1), pt(51.6, -0.1), pt(51.5, -0.1)];
    const trimmed = trimRoutePrivacy(route, home, 200);
    // first two (near home) and the last (home) removed -> only the far point remains
    expect(trimmed.length).toBe(1);
    expect(trimmed[0].lat).toBe(51.6);
  });
  it('is a no-op with no home or zero radius', () => {
    const route = [pt(0, 0), pt(1, 1)];
    expect(trimRoutePrivacy(route, null, 500)).toHaveLength(2);
    expect(trimRoutePrivacy(route, { lat: 0, lon: 0 }, 0)).toHaveLength(2);
  });
});

describe('milestones', () => {
  it('fires once per whole km', () => {
    const m = new MilestoneTracker('kmh');
    expect(m.update(500)).toBeNull();
    expect(m.update(1000)).toBe(1);
    expect(m.update(1500)).toBeNull();
    expect(m.update(2000)).toBe(2);
  });
});

describe('overspeed tier', () => {
  it('escalates with ratio', () => {
    const limit = 10;
    expect(overspeedTier(8, limit)).toBe('ok');
    expect(overspeedTier(9.2, limit)).toBe('warn');
    expect(overspeedTier(10.5, limit)).toBe('over');
    expect(overspeedTier(12, limit)).toBe('severe');
    expect(overspeedTier(50, 0)).toBe('ok'); // no limit
  });
});

describe('period filter', () => {
  it('keeps trips within the window', () => {
    const now = Date.UTC(2026, 5, 15);
    const mk = (daysAgo: number): TripSummary => ({
      id: String(daysAgo), startedUtc: new Date(now - daysAgo * 86400000).toISOString(),
      durationMs: 0, distanceM: 0, maxSpeedMps: 0, avgSpeedMps: 0, elevationGainM: 0, mode: 'vehicle', smoothnessScore: 0,
    });
    const trips = [mk(1), mk(10), mk(200)];
    expect(filterByPeriod(trips, 'week', now)).toHaveLength(1);
    expect(filterByPeriod(trips, 'month', now)).toHaveLength(2);
    expect(filterByPeriod(trips, 'all', now)).toHaveLength(3);
  });
});

describe('elevation stats', () => {
  it('separates gain and loss and bounds grade', () => {
    const trip = { route: [pt(51.5, -0.1, 10), pt(51.5009, -0.1, 30), pt(51.5018, -0.1, 15)] } as Trip;
    const e = elevationStats(trip);
    expect(e.gainM).toBeCloseTo(20, 0);
    expect(e.lossM).toBeCloseTo(15, 0);
    expect(e.maxGradePct).toBeGreaterThan(0);
  });
});
