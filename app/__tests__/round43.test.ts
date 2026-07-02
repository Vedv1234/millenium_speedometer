import { nearestRouteIndexByTime, waypointDistanceAlongM, waypointsByKind, waypointIcon } from '../src/stats/waypoints';
import { TripEngine } from '../src/trip/tripEngine';
import type { RoutePoint, Waypoint, GpsFix } from '../src/types';

const rp = (t: number, lat: number, lon: number): RoutePoint => ({ t, lat, lon, speedMps: 5, alt: null });
const wp = (t: number, kind: Waypoint['kind']): Waypoint => ({ t, lat: 0, lon: 0, kind });

describe('waypoint analysis', () => {
  // ~111m between consecutive points (0.001° lon)
  const route = [rp(0, 0, 0), rp(10000, 0, 0.001), rp(20000, 0, 0.002), rp(30000, 0, 0.003)];
  it('finds the nearest route index by time', () => {
    expect(nearestRouteIndexByTime(route, 0)).toBe(0);
    expect(nearestRouteIndexByTime(route, 19000)).toBe(2);
    expect(nearestRouteIndexByTime([], 5)).toBe(-1);
  });
  it('distance-along uses the nearest point', () => {
    const d = waypointDistanceAlongM(route, { ...wp(20000, 'view') });
    expect(d).toBeGreaterThan(200); // ~2 segments ≈ 222m
    expect(d).toBeLessThan(260);
    expect(waypointDistanceAlongM(route, wp(0, 'photo'))).toBe(0);
  });
  it('counts by kind and maps icons', () => {
    const counts = waypointsByKind([wp(1, 'photo'), wp(2, 'photo'), wp(3, 'water')]);
    expect(counts[0]).toEqual({ kind: 'photo', count: 2 });
    expect(waypointIcon('water')).toBe('💧');
  });
});

describe('TripEngine waypoints', () => {
  const fix = (t: number, lat: number, lon: number): GpsFix => ({ t, lat, lon, speedMps: 5, accuracyM: 5, hasSpeed: true, headingDeg: null, altitudeM: null });
  it('records waypoints during a trip and includes them in finish()', () => {
    const e = new TripEngine();
    e.start(0);
    e.onGps(fix(1000, 0, 0), 5, 'run');
    e.markWaypoint('photo', fix(1500, 0, 0.0005));
    e.onGps(fix(2000, 0, 0.001), 5, 'run');
    e.markWaypoint('water', fix(2500, 0, 0.0015), 'fountain');
    const trip = e.finish(3000)!;
    expect(trip.waypoints).toHaveLength(2);
    expect(trip.waypoints![1]).toMatchObject({ kind: 'water', note: 'fountain' });
  });
  it('markWaypoint returns null when no trip is active', () => {
    const e = new TripEngine();
    expect(e.markWaypoint('view', fix(0, 0, 0))).toBeNull();
  });
});
