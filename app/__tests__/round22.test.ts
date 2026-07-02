import { distanceToPlaceM, withinRadius, nearestPlace } from '../src/places/proximity';
import { tripEndpoints, visitsByPlace, mostVisitedPlace, detectCommutes } from '../src/stats/placeStats';
import type { SavedPlace } from '../src/storage/places';
import type { TripSummary } from '../src/storage/trips';

const place = (id: string, name: string, lat: number, lon: number): SavedPlace => ({ id, name, lat, lon });
const summary = (id: string, over: Partial<TripSummary> = {}): TripSummary => ({
  id, startedUtc: '2026-06-10T08:00:00', durationMs: 1800000, distanceM: 10000, maxSpeedMps: 12,
  avgSpeedMps: 6, elevationGainM: 0, mode: 'bike', smoothnessScore: 100, ...over,
});

// Two places ~1.1 km apart (0.01° latitude ≈ 1.11 km).
const home = place('h', 'Home', 0, 0);
const work = place('w', 'Work', 0.01, 0);

describe('proximity', () => {
  it('distance and radius checks', () => {
    expect(distanceToPlaceM(0, 0, home)).toBe(0);
    const d = distanceToPlaceM(0.01, 0, home);
    expect(d).toBeGreaterThan(1000);
    expect(d).toBeLessThan(1200);
    expect(withinRadius(0, 0, home, 100)).toBe(true);
    expect(withinRadius(0.01, 0, home, 100)).toBe(false);
  });
  it('nearestPlace picks the closest', () => {
    const n = nearestPlace(0.0001, 0, [home, work])!;
    expect(n.place.name).toBe('Home');
    expect(nearestPlace(0, 0, [])).toBeNull();
  });
});

describe('trip endpoints', () => {
  it('labels start/end by nearest place within radius', () => {
    const t = summary('t', { startLat: 0, startLon: 0, endLat: 0.01, endLon: 0 });
    const ep = tripEndpoints(t, [home, work], 150);
    expect(ep.from).toBe('Home');
    expect(ep.to).toBe('Work');
  });
  it('returns null when no coords or out of radius', () => {
    expect(tripEndpoints(summary('t'), [home], 150)).toEqual({ from: null, to: null });
    const far = summary('t', { startLat: 5, startLon: 5, endLat: 5, endLon: 5 });
    expect(tripEndpoints(far, [home], 150).from).toBeNull();
  });
});

describe('visits & commutes', () => {
  const trips = [
    summary('1', { startLat: 0, startLon: 0, endLat: 0.01, endLon: 0 }),   // Home → Work
    summary('2', { startLat: 0.01, startLon: 0, endLat: 0, endLon: 0 }),   // Work → Home
    summary('3', { startLat: 0, startLon: 0, endLat: 0, endLon: 0 }),       // Home → Home (not a commute)
  ];
  it('counts visits per place', () => {
    const v = visitsByPlace(trips, [home, work], 150);
    const h = v.find((x) => x.name === 'Home')!;
    expect(h.total).toBe(4); // starts in 1&3, ends in 2&3
    expect(mostVisitedPlace(trips, [home, work], 150)!.name).toBe('Home');
  });
  it('detects commutes between distinct places', () => {
    const c = detectCommutes(trips, [home, work], 150);
    expect(c.count).toBe(2); // trips 1 and 2; trip 3 is same place
    expect(c.topRoute).toBe('Home ↔ Work');
  });
});
