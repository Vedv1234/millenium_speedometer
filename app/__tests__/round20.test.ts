import { requiredPace, goalSplitTimes } from '../src/stats/goalPace';
import { detectIntervals } from '../src/stats/intervals';
import { speedByGradeBand } from '../src/stats/elevationSpeed';
import { thirdsSplit } from '../src/stats/thirdsSplit';
import { rollingSpeedCv } from '../src/stats/rollingConsistency';
import { daysSinceLastTrip, inactivityStatus } from '../src/stats/reminders';
import { projectArrival } from '../src/stats/finishProjection';
import { weeklyActiveCaloriesEst } from '../src/stats/calorieGoal';
import { racePredictions } from '../src/stats/racePredict';
import { mpsToKnots } from '../src/stats/knots';
import type { RoutePoint, Trip } from '../src/types';
import type { TripSummary } from '../src/storage/trips';

const pt = (t: number, lat: number, lon = 0, speedMps = 10, alt: number | null = null): RoutePoint => ({ t, lat, lon, speedMps, alt });
const trip = (route: RoutePoint[], over: Partial<Trip> = {}): Trip => ({
  id: 't', startedUtc: '2026-06-10T08:00:00', endedUtc: '', durationMs: route.length ? route[route.length - 1].t : 0,
  distanceM: 1000, maxSpeedMps: Math.max(0, ...route.map((p) => p.speedMps)), avgSpeedMps: 5,
  elevationGainM: 0, mode: 'run', route, harshEvents: [], smoothnessScore: 100, ...over,
});
const summary = (startedUtc: string, over: Partial<TripSummary> = {}): TripSummary => ({
  id: startedUtc, startedUtc, durationMs: 1800000, distanceM: 10000, maxSpeedMps: 12,
  avgSpeedMps: 6, elevationGainM: 0, mode: 'run', smoothnessScore: 100, ...over,
});

describe('goal pace', () => {
  it('computes required pace and speed', () => {
    const p = requiredPace(10, 3000); // 10km in 50min → 300s/km, 3.33 m/s
    expect(p.secPerKm).toBe(300);
    expect(p.speedMps).toBeCloseTo(3.33, 1);
    expect(requiredPace(0, 100).secPerKm).toBe(0);
  });
  it('builds even cumulative split targets', () => {
    const s = goalSplitTimes(5, 1500, 1); // 5km in 1500s → 300s/km
    expect(s).toHaveLength(5);
    expect(s[0].cumSec).toBe(300);
    expect(s[4].cumSec).toBe(1500);
  });
  it('includes a final partial split', () => {
    const s = goalSplitTimes(2.5, 750, 1);
    expect(s[s.length - 1].km).toBe(2.5);
    expect(s[s.length - 1].cumSec).toBe(750);
  });
});

describe('interval detection', () => {
  it('finds work reps separated by rest', () => {
    // 3 bursts of high speed with low-speed gaps
    const route: RoutePoint[] = [];
    let t = 0;
    for (let rep = 0; rep < 3; rep++) {
      for (let i = 0; i < 6; i++) route.push(pt(t += 5000, 0, 0, 10)); // 30s work
      for (let i = 0; i < 4; i++) route.push(pt(t += 5000, 0, 0, 1));  // 20s rest
    }
    const iv = detectIntervals(trip(route));
    expect(iv.reps).toBe(3);
    expect(iv.avgWorkSpeedMps).toBeGreaterThan(8);
    expect(iv.avgRestSec).toBeGreaterThan(0);
  });
  it('returns zero reps for a steady ride', () => {
    expect(detectIntervals(trip([pt(0, 0, 0, 10), pt(60000, 0, 0, 10)])).reps).toBe(0);
  });
});

describe('elevation speed', () => {
  it('separates uphill/flat/downhill average speed', () => {
    const route = [pt(0, 0, 0, 5, 0), pt(10000, 0.0009, 0, 5, 10), pt(20000, 0.0018, 0, 15, 0)];
    const g = speedByGradeBand(trip(route));
    expect(g.uphillMps).toBeGreaterThan(0);
    expect(g.downhillMps).toBeGreaterThan(0);
  });
});

describe('thirds split', () => {
  it('labels a fading effort', () => {
    const route = [pt(0, 0, 0, 12), pt(10000, 0, 0, 12), pt(20000, 0, 0, 8), pt(30000, 0, 0, 4)];
    const s = thirdsSplit(trip(route));
    expect(s.thirds).toHaveLength(3);
    expect(s.shape).toBe('fading');
  });
});

describe('rolling consistency', () => {
  it('steady ride scores higher than surging', () => {
    const steady = trip(Array.from({ length: 60 }, (_, i) => pt(i * 1000, 0, 0, 10)));
    const surging = trip(Array.from({ length: 60 }, (_, i) => pt(i * 1000, 0, 0, i % 2 ? 4 : 16)));
    expect(rollingSpeedCv(steady)).toBeGreaterThan(rollingSpeedCv(surging));
  });
});

describe('reminders', () => {
  it('days since last trip and due status', () => {
    const now = new Date('2026-06-15T12:00:00').getTime();
    const trips = [summary('2026-06-10T08:00:00')];
    expect(daysSinceLastTrip(trips, now)).toBe(5);
    expect(inactivityStatus(trips, 3, now).due).toBe(true);
    expect(inactivityStatus(trips, 7, now).due).toBe(false);
    expect(daysSinceLastTrip([], now)).toBe(Infinity);
  });
});

describe('finish projection', () => {
  it('projects ETA from current average pace', () => {
    const p = projectArrival(1000, 200000, 5000); // 1km in 200s → 5 m/s, 4km left → 800s
    expect(p.etaSec).toBe(800);
    expect(p.projectedTotalSec).toBe(1000);
  });
  it('withholds projection until enough progress', () => {
    expect(projectArrival(10, 5000, 5000).etaSec).toBeNull();
  });
});

describe('weekly calories', () => {
  it('estimates active calories in the last week', () => {
    const now = new Date('2026-06-15T12:00:00').getTime();
    const trips = [summary('2026-06-14T08:00:00', { mode: 'run', avgSpeedMps: 3, durationMs: 1800000 })];
    expect(weeklyActiveCaloriesEst(trips, 70, now)).toBeGreaterThan(0);
    expect(weeklyActiveCaloriesEst([summary('2026-06-14T08:00:00', { mode: 'vehicle' })], 70, now)).toBe(0);
  });
});

describe('race predictions & knots', () => {
  it('predicts longer races slower per km than the 5k base', () => {
    const trips = [summary('2026-06-01T08:00:00', { mode: 'run', avgSpeedMps: 4 })];
    const preds = racePredictions(trips);
    expect(preds).toHaveLength(4);
    const fiveK = preds.find((p) => p.label === '5K')!;
    const marathon = preds.find((p) => p.label === 'Marathon')!;
    expect(marathon.sec / 42.195).toBeGreaterThan(fiveK.sec / 5);
    expect(racePredictions([summary('x', { mode: 'vehicle' })])).toHaveLength(0);
  });
  it('converts m/s to knots', () => {
    expect(mpsToKnots(10)).toBeCloseTo(19.4, 1);
  });
});
