import { speedPercentiles } from '../src/stats/percentiles';
import { stopCount, stopsPerKm } from '../src/stats/stops';
import { tripFuelLitres, fuelCost } from '../src/stats/fuel';
import { tripsByHour, tripsByWeekday, rollingDistanceM } from '../src/stats/timePatterns';
import { accelDistribution } from '../src/stats/accel';
import { parseCsv } from '../src/trip/csvParse';
import type { RoutePoint, Trip } from '../src/types';
import type { TripSummary } from '../src/storage/trips';

const pt = (t: number, speedMps: number, lat = 0, lon = 0): RoutePoint => ({ t, lat, lon, speedMps, alt: null });
const trip = (over: Partial<Trip>): Trip => ({
  id: 't', startedUtc: '', endedUtc: '', durationMs: 0, distanceM: 0, maxSpeedMps: 0,
  avgSpeedMps: 0, elevationGainM: 0, mode: 'vehicle', route: [], harshEvents: [], smoothnessScore: 100, ...over,
});

describe('percentiles', () => {
  it('orders median <= p85 <= p95', () => {
    const route = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((s, i) => pt(i * 1000, s));
    const p = speedPercentiles(trip({ route }));
    expect(p.median).toBeLessThanOrEqual(p.p85);
    expect(p.p85).toBeLessThanOrEqual(p.p95);
  });
});

describe('stops', () => {
  it('counts distinct stop episodes', () => {
    const route = [pt(0, 5), pt(1000, 0), pt(2000, 5), pt(3000, 0)]; // move,stop,move,stop -> 2
    expect(stopCount(trip({ route }))).toBe(2);
    expect(stopsPerKm(trip({ route, distanceM: 2000 }))).toBeCloseTo(1, 1);
  });
});

describe('fuel', () => {
  it('estimates litres + cost for vehicle only', () => {
    const t = trip({ mode: 'vehicle', distanceM: 100000, route: [pt(0, 10), pt(1000, 10)] }); // 100km
    const litres = tripFuelLitres(t, 8); // ~8L
    expect(litres).toBeGreaterThan(7);
    expect(fuelCost(litres, 1.5)).toBeCloseTo(litres * 1.5, 2);
    expect(tripFuelLitres(trip({ mode: 'bike', distanceM: 100000 }), 8)).toBe(0);
  });
});

describe('time patterns', () => {
  it('bins by hour and weekday and rolls distance', () => {
    const mk = (iso: string, dist: number): TripSummary => ({
      id: iso, startedUtc: iso, durationMs: 0, distanceM: dist, maxSpeedMps: 0, avgSpeedMps: 0, elevationGainM: 0, mode: 'vehicle', smoothnessScore: 0,
    });
    const trips = [mk('2026-06-15T09:00:00', 5000), mk('2026-06-15T18:00:00', 3000)];
    expect(tripsByHour(trips).reduce((a, b) => a + b, 0)).toBe(2);
    expect(tripsByWeekday(trips).reduce((a, b) => a + b, 0)).toBe(2);
    const now = new Date('2026-06-16T00:00:00').getTime();
    expect(rollingDistanceM(trips, 7, now)).toBe(8000);
    expect(rollingDistanceM(trips, 0, now)).toBe(0);
  });
});

describe('accel distribution', () => {
  it('bins acceleration into 5 buckets', () => {
    const route = [pt(0, 0), pt(1000, 5), pt(2000, 5), pt(3000, 0)]; // +5/s, 0, -5/s
    const bins = accelDistribution(trip({ route }));
    expect(bins).toHaveLength(5);
    expect(bins.reduce((a, b) => a + b.count, 0)).toBe(3);
  });
});

describe('csv round-trip', () => {
  it('parses an exported-style CSV back to a trip', () => {
    const csv = [
      'time_iso,lat,lon,speed_mps,altitude_m',
      '2026-01-01T00:00:00.000Z,51.5,-0.1,10,12',
      '2026-01-01T00:00:10.000Z,51.501,-0.1,11,14',
      '2026-01-01T00:00:20.000Z,51.502,-0.1,12,16',
    ].join('\n');
    const t = parseCsv(csv);
    expect(t).not.toBeNull();
    expect(t!.route).toHaveLength(3);
    expect(t!.maxSpeedMps).toBe(12);
    expect(parseCsv('header\nonlyone')).toBeNull();
  });
});
