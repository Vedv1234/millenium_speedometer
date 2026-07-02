import { tripToGpx, multiTripGpx } from '../src/trip/gpxBuild';
import { tripToGeoJSON } from '../src/trip/geojsonBuild';
import { lapsFromSplits, lapStats, lapConsistency, negativeSplitLaps } from '../src/stats/laps';
import type { RoutePoint, Trip, Waypoint, TripSplit } from '../src/types';

const pt = (t: number, lat: number, lon: number, speedMps = 5): RoutePoint => ({ t, lat, lon, speedMps, alt: 100 });
const trip = (over: Partial<Trip> = {}): Trip => ({
  id: 't', startedUtc: '2026-06-10T08:00:00', endedUtc: '', durationMs: 600000, distanceM: 3000,
  maxSpeedMps: 6, avgSpeedMps: 5, elevationGainM: 0, mode: 'run',
  route: [pt(0, 51.5, -0.12), pt(60000, 51.51, -0.12)], harshEvents: [], smoothnessScore: 100, ...over,
});

describe('GPX export', () => {
  it('includes track points and waypoint <wpt> elements', () => {
    const wps: Waypoint[] = [{ t: 30000, lat: 51.505, lon: -0.12, kind: 'water', note: 'fountain' }];
    const gpx = tripToGpx(trip({ waypoints: wps, name: 'Park & loop' }));
    expect(gpx).toContain('<trkpt lat="51.500000"');
    expect(gpx).toContain('<wpt lat="51.505000"');
    expect(gpx).toContain('water: fountain');
    expect(gpx).toContain('Park &amp; loop'); // XML-escaped name
  });
  it('multi-trip GPX has one track per trip', () => {
    const xml = multiTripGpx([trip({ id: 'a' }), trip({ id: 'b' })]);
    expect(xml.match(/<trk>/g)).toHaveLength(2);
  });
});

describe('GeoJSON waypoints', () => {
  it('adds Point features for waypoints', () => {
    const wps: Waypoint[] = [{ t: 1, lat: 51.5, lon: -0.12, kind: 'view' }];
    const gj = JSON.parse(tripToGeoJSON(trip({ waypoints: wps })));
    const points = gj.features.filter((f: { geometry: { type: string } }) => f.geometry.type === 'Point');
    expect(points).toHaveLength(1);
    expect(points[0].properties.kind).toBe('view');
  });
});

describe('lap analytics', () => {
  const splits: TripSplit[] = [
    { t: 0, distanceM: 1000, elapsedMs: 300000 }, // lap 1: 1km / 5:00
    { t: 0, distanceM: 2000, elapsedMs: 540000 }, // lap 2: 1km / 4:00 (faster)
  ];
  // final segment to 3000m / 600000ms = lap 3
  const t = trip({ splits, distanceM: 3000, durationMs: 600000 });
  it('derives per-lap distance/time/speed from cumulative splits', () => {
    const laps = lapsFromSplits(t);
    expect(laps).toHaveLength(3);
    expect(laps[0].distanceM).toBe(1000);
    expect(laps[1].durationMs).toBe(240000);
    expect(laps[1].avgSpeedMps).toBeGreaterThan(laps[0].avgSpeedMps);
  });
  it('lapStats finds fastest/slowest by speed', () => {
    const laps = lapsFromSplits(t);
    const s = lapStats(laps);
    expect(s.fastestIndex).toBe(3); // last lap: 1km in 60s
    expect(s.slowestIndex).toBe(1);
    expect(s.avgLapMs).toBeGreaterThan(0);
  });
  it('consistency and negative split', () => {
    const laps = lapsFromSplits(t);
    expect(lapConsistency(laps)).toBeGreaterThanOrEqual(0);
    expect(negativeSplitLaps(laps)).toBe(true); // laps get faster
    expect(lapConsistency([])).toBe(100);
  });
});
