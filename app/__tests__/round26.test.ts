import { stoppingDistanceM, safeFollowingDistanceM } from '../src/safety/stoppingDistance';
import { drivingBreakDue } from '../src/safety/breakReminder';
import { tripSafetyScore, safetyGrade } from '../src/stats/safetyScore';
import { nightFraction, isNightTrip } from '../src/stats/nightDriving';
import { speedingDetail } from '../src/stats/speedingStats';
import { idleTimeMs, excessiveIdle } from '../src/stats/idling';
import type { RoutePoint, Trip, HarshEvent } from '../src/types';

// Build route points at a given local hour (so night detection is deterministic).
const atHour = (hour: number, idx: number, speedMps: number): RoutePoint => {
  const d = new Date(2026, 5, 10, hour, 0, idx * 10);
  return { t: d.getTime(), lat: idx * 0.001, lon: 0, speedMps, alt: null };
};
const trip = (route: RoutePoint[], over: Partial<Trip> = {}): Trip => ({
  id: 't', startedUtc: '2026-06-10T08:00:00', endedUtc: '', durationMs: route.length ? route[route.length - 1].t - route[0].t : 0,
  distanceM: 1000, maxSpeedMps: Math.max(0, ...route.map((p) => p.speedMps)), avgSpeedMps: 8,
  elevationGainM: 0, mode: 'vehicle', route, harshEvents: [], smoothnessScore: 100, ...over,
});

describe('stopping & following distance', () => {
  it('grows with speed; reaction component scales linearly', () => {
    const slow = stoppingDistanceM(10, 1, 0.7);
    const fast = stoppingDistanceM(20, 1, 0.7);
    expect(fast).toBeGreaterThan(slow * 2); // braking term is quadratic
    expect(stoppingDistanceM(0)).toBe(0);
    expect(safeFollowingDistanceM(10, 2)).toBe(20);
  });
});

describe('break reminder', () => {
  it('due after threshold', () => {
    expect(drivingBreakDue(130 * 60000, 120).due).toBe(true);
    expect(drivingBreakDue(60 * 60000, 120).due).toBe(false);
    expect(drivingBreakDue(999 * 60000, 0).due).toBe(false); // off
  });
});

describe('safety score', () => {
  it('clean steady trip scores higher than harsh erratic one', () => {
    const steady = trip([atHour(10, 0, 10), atHour(10, 1, 10), atHour(10, 2, 10)]);
    const harsh: HarshEvent[] = Array.from({ length: 6 }, (_, i) => ({ t: i, kind: 'brake', magnitude: 5 }));
    const erratic = trip([atHour(10, 0, 2), atHour(10, 1, 20), atHour(10, 2, 3)], { harshEvents: harsh, distanceM: 500 });
    expect(tripSafetyScore(steady, 14)).toBeGreaterThan(tripSafetyScore(erratic, 14));
    expect(['A', 'B', 'C', 'D', 'F']).toContain(safetyGrade(tripSafetyScore(steady, 14)));
  });
});

describe('night driving', () => {
  it('detects a night trip', () => {
    const night = trip([atHour(22, 0, 10), atHour(22, 1, 10), atHour(22, 2, 10)]);
    const day = trip([atHour(13, 0, 10), atHour(13, 1, 10)]);
    expect(nightFraction(night)).toBeGreaterThan(0.5);
    expect(isNightTrip(night)).toBe(true);
    expect(isNightTrip(day)).toBe(false);
  });
});

describe('speeding detail', () => {
  it('measures time, distance and peak over the limit', () => {
    // limit 10 m/s; segment averages 15 → over
    const t = trip([atHour(10, 0, 20), atHour(10, 1, 20), atHour(10, 2, 5)]);
    const s = speedingDetail(t, 10);
    expect(s.timeOverMs).toBeGreaterThan(0);
    expect(s.maxOverMps).toBeGreaterThan(0);
    expect(speedingDetail(t, 0).timeOverMs).toBe(0); // no limit
  });
});

describe('idling', () => {
  it('sums idle time and flags excess', () => {
    const t = trip([atHour(10, 0, 0), atHour(10, 1, 0), atHour(10, 2, 10)]);
    expect(idleTimeMs(t)).toBeGreaterThan(0);
    expect(excessiveIdle(t, 5)).toBe(true);
    expect(excessiveIdle(t, 10000)).toBe(false);
  });
});
