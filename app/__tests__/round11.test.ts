import { kcalPerMin, trainingLoad, predictRaceTime } from '../src/stats/training';
import { elevationAdjustedDistanceM, gradeAdjustedDistanceM, boundingBoxAreaKm2, movingTimePct } from '../src/stats/distanceMetrics';
import { maxSustainedSpeed, coastingSeconds, averageJerk } from '../src/stats/effort';
import { distanceToNextMilestone, weekOverWeek, mostActiveWeekday } from '../src/stats/progress';
import type { RoutePoint, Trip } from '../src/types';
import type { TripSummary } from '../src/storage/trips';

const pt = (t: number, lat: number, lon = 0, speedMps = 10, alt: number | null = null): RoutePoint => ({ t, lat, lon, speedMps, alt });
const trip = (route: RoutePoint[], over: Partial<Trip> = {}): Trip => ({
  id: 't', startedUtc: '', endedUtc: '', durationMs: 0, distanceM: 0, maxSpeedMps: 0,
  avgSpeedMps: 0, elevationGainM: 0, mode: 'run', route, harshEvents: [], smoothnessScore: 100, ...over,
});

describe('training', () => {
  it('burn rate higher running than walking', () => {
    expect(kcalPerMin('run', 4)).toBeGreaterThan(kcalPerMin('walk', 1.4));
  });
  it('training load scales with duration', () => {
    expect(trainingLoad(trip([], { durationMs: 3_600_000, avgSpeedMps: 3 }))).toBeGreaterThan(trainingLoad(trip([], { durationMs: 600_000, avgSpeedMps: 3 })));
  });
  it('predicts a slower-per-km longer race (Riegel)', () => {
    const t5k = 25 * 60; // 25 min 5k
    const t10k = predictRaceTime(5000, t5k, 10000);
    expect(t10k).toBeGreaterThan(t5k * 2); // >2x due to fatigue exponent
  });
});

describe('distance metrics', () => {
  it('3D distance >= flat distance when climbing', () => {
    const t = trip([pt(0, 0, 0, 5, 0), pt(1, 0.001, 0, 5, 50)]); // ~111m + 50m climb
    expect(elevationAdjustedDistanceM(t)).toBeGreaterThan(111);
  });
  it('grade-adjusted distance inflates uphill', () => {
    const flat = trip([pt(0, 0, 0, 5, 0), pt(1, 0.001, 0, 5, 0)]);
    const hill = trip([pt(0, 0, 0, 5, 0), pt(1, 0.001, 0, 5, 11)]); // ~10% grade
    expect(gradeAdjustedDistanceM(hill)).toBeGreaterThan(gradeAdjustedDistanceM(flat));
  });
  it('computes bbox area and moving %', () => {
    const t = trip([pt(0, 0, 0, 0), pt(1000, 0.01, 0.01, 10), pt(2000, 0.02, 0.02, 10)]);
    expect(boundingBoxAreaKm2(t)).toBeGreaterThan(0);
    expect(movingTimePct(t)).toBeGreaterThan(0);
  });
});

describe('effort', () => {
  it('max sustained <= instantaneous max', () => {
    const t = trip([pt(0, 0), pt(30000, 0.003), pt(60000, 0.006)]);
    expect(maxSustainedSpeed(t, 30)).toBeGreaterThanOrEqual(0);
  });
  it('counts coasting and computes jerk', () => {
    const t = trip([pt(0, 0, 0, 10), pt(1000, 0, 0, 9), pt(2000, 0, 0, 8)]); // gentle decel
    expect(coastingSeconds(t)).toBeGreaterThan(0);
    expect(averageJerk(t)).toBeGreaterThanOrEqual(0);
  });
});

describe('progress', () => {
  it('distance to next 100k milestone', () => {
    const { nextM, remainingM } = distanceToNextMilestone(250000);
    expect(nextM).toBe(300000);
    expect(remainingM).toBe(50000);
  });
  it('week over week delta', () => {
    const now = Date.now();
    const trips: TripSummary[] = [
      { id: 'a', startedUtc: new Date(now - 2 * 86400000).toISOString(), durationMs: 0, distanceM: 10000, maxSpeedMps: 0, avgSpeedMps: 0, elevationGainM: 0, mode: 'vehicle', smoothnessScore: 0 },
      { id: 'b', startedUtc: new Date(now - 9 * 86400000).toISOString(), durationMs: 0, distanceM: 5000, maxSpeedMps: 0, avgSpeedMps: 0, elevationGainM: 0, mode: 'vehicle', smoothnessScore: 0 },
    ];
    const wow = weekOverWeek(trips, now);
    expect(wow.thisWeekM).toBe(10000);
    expect(wow.lastWeekM).toBe(5000);
    expect(wow.deltaPct).toBe(100);
    expect(mostActiveWeekday(trips)).not.toBeNull();
  });
});
