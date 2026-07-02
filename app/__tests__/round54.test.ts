import { corridorKey, medianDurationMs, medianDistanceM, tripsOnCorridor, predictArrivalMs, leaveByMs, commuteCorridors, nextDailyArrival } from '../src/commute/predict';
import type { TripSummary } from '../src/storage/trips';
import type { SavedPlace } from '../src/storage/places';

const place = (id: string, name: string, lat: number, lon: number): SavedPlace => ({ id, name, lat, lon });
const home = place('h', 'Home', 0, 0);
const work = place('w', 'Work', 0.01, 0); // ~1.1 km north
const places = [home, work];

const trip = (id: string, durMs: number, distM: number, fromHome: boolean): TripSummary => ({
  id, startedUtc: '2026-06-10T08:00:00', durationMs: durMs, distanceM: distM, maxSpeedMps: 12, avgSpeedMps: 6,
  elevationGainM: 0, mode: 'bike', smoothnessScore: 100,
  startLat: fromHome ? 0 : 0.01, startLon: 0, endLat: fromHome ? 0.01 : 0, endLon: 0,
});

describe('corridor basics', () => {
  it('key is direction-independent', () => {
    expect(corridorKey('Home', 'Work')).toBe(corridorKey('Work', 'Home'));
  });
  it('medians', () => {
    expect(medianDurationMs([trip('a', 600000, 1000, true), trip('b', 1200000, 1000, true), trip('c', 900000, 1000, true)])).toBe(900000);
    expect(medianDistanceM([trip('a', 1, 1000, true), trip('b', 1, 2000, true)])).toBe(1500);
  });
});

describe('corridor grouping', () => {
  const trips = [
    trip('1', 600000, 1100, true),  // Home → Work
    trip('2', 660000, 1100, false), // Work → Home
    trip('3', 540000, 1100, true),  // Home → Work
  ];
  it('finds trips on a corridor in both directions', () => {
    expect(tripsOnCorridor(trips, places, 'Home', 'Work', 150)).toHaveLength(3);
  });
  it('aggregates corridors with stats', () => {
    const cor = commuteCorridors(trips, places, 150, 2);
    expect(cor).toHaveLength(1);
    expect(cor[0].count).toBe(3);
    expect(cor[0].medianDurationMs).toBe(600000);
    expect(cor[0].typicalSpeedMps).toBeGreaterThan(0);
  });
  it('respects the minimum-trips threshold', () => {
    expect(commuteCorridors([trips[0]], places, 150, 2)).toHaveLength(0);
  });
});

describe('arrival math', () => {
  it('predict arrival and leave-by are inverses', () => {
    const depart = 1_000_000;
    const dur = 600_000;
    expect(predictArrivalMs(depart, dur)).toBe(1_600_000);
    expect(leaveByMs(1_600_000, dur)).toBe(depart);
  });
  it('next daily arrival rolls to tomorrow when passed', () => {
    const now = new Date('2026-06-15T10:00:00').getTime();
    expect(new Date(nextDailyArrival(9, 0, now)).getDate()).toBe(16); // 9am already passed
    expect(new Date(nextDailyArrival(18, 0, now)).getDate()).toBe(15);
  });
});
