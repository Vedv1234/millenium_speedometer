import { tagBreakdown, topTags } from '../src/stats/tagStats';
import { buildIntervalWorkout, workoutTotals, currentWorkoutSegment } from '../src/workout/builder';
import { detectLapsByStart } from '../src/stats/lapDetect';
import { tripLegs } from '../src/stats/tripLegs';
import { climbingByMode, biggestClimbs } from '../src/stats/climbingTotals';
import type { RoutePoint, Trip } from '../src/types';
import type { TripSummary } from '../src/storage/trips';

const pt = (t: number, lat: number, lon = 0, speedMps = 10): RoutePoint => ({ t, lat, lon, speedMps, alt: null });
const trip = (route: RoutePoint[], over: Partial<Trip> = {}): Trip => ({
  id: 't', startedUtc: '2026-06-10T08:00:00', endedUtc: '', durationMs: route.length ? route[route.length - 1].t : 0,
  distanceM: 1000, maxSpeedMps: 12, avgSpeedMps: 6, elevationGainM: 0, mode: 'run', route,
  harshEvents: [], smoothnessScore: 100, ...over,
});
const summary = (id: string, over: Partial<TripSummary> = {}): TripSummary => ({
  id, startedUtc: '2026-06-10T08:00:00', durationMs: 1800000, distanceM: 10000, maxSpeedMps: 12,
  avgSpeedMps: 6, elevationGainM: 100, mode: 'bike', smoothnessScore: 100, ...over,
});

describe('tag stats', () => {
  it('aggregates distance and speed per tag', () => {
    const trips = [
      summary('1', { tags: ['commute'], distanceM: 10000, avgSpeedMps: 5 }),
      summary('2', { tags: ['commute', 'rain'], distanceM: 20000, avgSpeedMps: 7 }),
    ];
    const tb = tagBreakdown(trips);
    const commute = tb.find((t) => t.tag === 'commute')!;
    expect(commute.count).toBe(2);
    expect(commute.distanceM).toBe(30000);
    expect(topTags(trips, 1)).toHaveLength(1);
  });
});

describe('interval workout', () => {
  it('builds warmup/reps/cooldown and totals', () => {
    const w = buildIntervalWorkout(120, 4, 60, 30, 120);
    // 1 warmup + 4*(hard+easy) + 1 cooldown = 10 segments
    expect(w).toHaveLength(10);
    const totals = workoutTotals(w);
    expect(totals.reps).toBe(4);
    expect(totals.hardSec).toBe(240);
    expect(totals.totalSec).toBe(120 + 4 * 90 + 120);
  });
  it('finds the current segment by elapsed time', () => {
    const w = buildIntervalWorkout(60, 2, 60, 30, 60); // warmup[0,60) hard1[60,120) easy1[120,150) ...
    expect(currentWorkoutSegment(w, 30).segment!.kind).toBe('warmup');
    expect(currentWorkoutSegment(w, 90).segment!.kind).toBe('hard');
    expect(currentWorkoutSegment(w, 90).segment!.rep).toBe(1);
    expect(currentWorkoutSegment(w, 100000).done).toBe(true);
  });
});

describe('auto laps', () => {
  it('counts returns to the start point', () => {
    // out ~0.001° (~111m) then back to start, twice
    const route: RoutePoint[] = [];
    let t = 0;
    for (let loop = 0; loop < 2; loop++) {
      route.push(pt(t += 10000, 0, 0));        // at start
      route.push(pt(t += 10000, 0, 0.001));    // away (>2*radius)
      route.push(pt(t += 10000, 0, 0));        // back to start
    }
    const laps = detectLapsByStart(trip(route), 30);
    expect(laps.length).toBeGreaterThanOrEqual(1);
    expect(laps[0].splitSec).toBeGreaterThan(0);
  });
});

describe('trip legs', () => {
  it('splits at a long stop', () => {
    const route: RoutePoint[] = [];
    let t = 0;
    for (let i = 0; i < 5; i++) route.push(pt(t += 10000, 0, i * 0.001, 10)); // leg 1 moving
    for (let i = 0; i < 20; i++) route.push(pt(t += 10000, 0, 0.004, 0));      // ~200s stop
    for (let i = 0; i < 5; i++) route.push(pt(t += 10000, 0, 0.004 + i * 0.001, 10)); // leg 2 moving
    const legs = tripLegs(trip(route), 120);
    expect(legs.length).toBe(2);
    expect(legs[0].stopAfterSec).toBeGreaterThanOrEqual(120);
  });
});

describe('climbing totals', () => {
  it('sums by mode and ranks biggest', () => {
    const trips = [
      summary('1', { mode: 'bike', elevationGainM: 500 }),
      summary('2', { mode: 'run', elevationGainM: 1200 }),
      summary('3', { mode: 'bike', elevationGainM: 300 }),
    ];
    const cbm = climbingByMode(trips);
    expect(cbm.find((c) => c.mode === 'bike')!.elevationGainM).toBe(800);
    expect(biggestClimbs(trips, 1)[0].elevationGainM).toBe(1200);
  });
});
