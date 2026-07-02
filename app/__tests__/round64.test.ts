import { courseRecordedSec, courseElapsedAtDistance, courseDistanceAtElapsed, courseGhostGap, projectedCourseFinishSec, formatGap } from '../src/course/ghost';
import type { RoutePoint } from '../src/types';

// Straight eastward course, ~111 m per 0.001° lon, 10 s between points → ~11.1 m/s ghost.
const route: RoutePoint[] = Array.from({ length: 11 }, (_, i) => ({ t: i * 10000, lat: 0, lon: i * 0.001, speedMps: 11, alt: null }));

describe('course ghost timing', () => {
  it('recorded time is end minus start', () => {
    expect(courseRecordedSec(route)).toBe(100); // 10 points * 10s
  });
  it('elapsed-at-distance and distance-at-elapsed are consistent', () => {
    const total = 0.01 * 111320 * Math.cos(0); // ~1113 m
    const mid = courseDistanceAtElapsed(route, 50); // half the recorded time → ~half distance
    expect(mid).toBeGreaterThan(total * 0.4);
    expect(mid).toBeLessThan(total * 0.6);
    // round-trip: elapsed to reach `mid` ≈ 50 s
    expect(courseElapsedAtDistance(route, mid)).toBeCloseTo(50, -1);
  });
  it('clamps beyond the ends', () => {
    expect(courseDistanceAtElapsed(route, -5)).toBe(0);
    expect(courseDistanceAtElapsed(route, 9999)).toBeGreaterThan(1000);
    expect(courseElapsedAtDistance(route, 0)).toBe(0);
  });
});

describe('ghost gap', () => {
  it('ahead when you cover the same distance faster', () => {
    // At 40 s elapsed the ghost is ~445 m along; if you're already at 600 m, you're ahead.
    const gap = courseGhostGap(route, 600, 40);
    expect(gap.gapM).toBeGreaterThan(0);
    expect(gap.gapSec).toBeGreaterThan(0);
    expect(gap.ahead).toBe(true);
  });
  it('behind when slower', () => {
    const gap = courseGhostGap(route, 200, 40);
    expect(gap.ahead).toBe(false);
    expect(gap.gapSec).toBeLessThan(0);
  });
  it('zero/guard for no elapsed time', () => {
    expect(courseGhostGap(route, 100, 0).gapSec).toBe(0);
  });
});

describe('projection & format', () => {
  it('projects finish from current average', () => {
    const proj = projectedCourseFinishSec(route, 556, 50); // ~half in 50 s → ~100 s total
    expect(proj).toBeGreaterThan(80);
    expect(proj).toBeLessThan(120);
  });
  it('formatGap shows sign and mm:ss', () => {
    expect(formatGap(75)).toBe('+1:15');
    expect(formatGap(-75)).toBe('-1:15');
  });
});
