import { caloriesFor, co2GramsFor, accelTime, movingStoppedSplit, speedHistogram } from '../src/stats/tripAnalytics';
import type { Trip, RoutePoint } from '../src/types';

function pt(t: number, speedMps: number): RoutePoint {
  return { t, lat: 0, lon: 0, speedMps, alt: null };
}

function makeTrip(route: RoutePoint[], over: Partial<Trip> = {}): Trip {
  return {
    id: 't', startedUtc: '', endedUtc: '', durationMs: 0, distanceM: 0,
    maxSpeedMps: 0, avgSpeedMps: 0, elevationGainM: 0, mode: 'vehicle',
    route, harshEvents: [], smoothnessScore: 100, ...over,
  };
}

describe('trip analytics', () => {
  it('estimates calories higher for running than still', () => {
    // 10 minutes of route at constant speed
    const route = Array.from({ length: 61 }, (_, i) => pt(i * 10000, 3.0)); // 10 min, 3 m/s
    const run = caloriesFor(makeTrip(route, { mode: 'run' }));
    const still = caloriesFor(makeTrip(route, { mode: 'still' }));
    expect(run).toBeGreaterThan(still);
    expect(run).toBeGreaterThan(0);
  });

  it('only counts CO2 for vehicle trips', () => {
    const route = [pt(0, 10), pt(1000, 10)];
    expect(co2GramsFor(makeTrip(route, { mode: 'vehicle', distanceM: 10000 }))).toBe(1200);
    expect(co2GramsFor(makeTrip(route, { mode: 'bike', distanceM: 10000 }))).toBe(0);
  });

  it('measures 0->target acceleration time', () => {
    // rest at t=0, reach 27.8 m/s (100 km/h) at t=8000ms
    const route = [pt(0, 0), pt(4000, 14), pt(8000, 28), pt(12000, 30)];
    const t = accelTime(makeTrip(route), 100 / 3.6);
    expect(t).toBeCloseTo(8, 1);
  });

  it('splits moving vs stopped time', () => {
    const route = [pt(0, 0), pt(10000, 0), pt(20000, 10), pt(30000, 10)];
    const s = movingStoppedSplit(makeTrip(route));
    expect(s.stoppedMs).toBe(10000); // first segment avg 0
    expect(s.movingMs).toBe(20000); // last two segments moving
  });

  it('buckets time into speed bands by segment-average speed', () => {
    const route = [pt(0, 0), pt(10000, 0), pt(20000, 30)];
    const h = speedHistogram(makeTrip(route), 20, 'kmh', 6);
    expect(h[0].seconds).toBe(10); // first segment avg 0 -> 0-20 band
    // second segment avg = (0+30)/2 = 15 m/s = 54 km/h -> band 2 (40-60)
    expect(h[2].seconds).toBe(10);
  });
});
