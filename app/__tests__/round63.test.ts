import { distancePointToSegmentM, distanceToPath, nearestVertexIndex } from '../src/geo/pointToPath';
import { cumulativeM, courseLengthM, progressAlongM, remainingDistanceM, isOffCourse, courseStatus } from '../src/course/follow';
import type { RoutePoint } from '../src/types';

// A straight ~0.01° (≈1.11 km) eastward course at the equator, 0.001° steps.
const pt = (lon: number): RoutePoint => ({ t: 0, lat: 0, lon, speedMps: 0, alt: null });
const route = Array.from({ length: 11 }, (_, i) => pt(i * 0.001));

describe('point to path', () => {
  it('zero on the line, grows off it', () => {
    expect(distancePointToSegmentM(0, 0.0005, 0, 0, 0, 0.001)).toBeCloseTo(0, 0);
    // ~0.001° north of the line ≈ 111 m
    const off = distanceToPath(0.001, 0.005, route);
    expect(off).toBeGreaterThan(90);
    expect(off).toBeLessThan(130);
  });
  it('nearest vertex index', () => {
    expect(nearestVertexIndex(0, 0.0049, route)).toBe(5);
  });
});

describe('course progress', () => {
  it('cumulative + total length', () => {
    const cum = cumulativeM(route);
    expect(cum[0]).toBe(0);
    expect(courseLengthM(route)).toBeGreaterThan(1000);
    expect(courseLengthM(route)).toBeLessThan(1200);
  });
  it('progress + remaining add up to the length', () => {
    const total = courseLengthM(route);
    const prog = progressAlongM(0, 0.005, route); // halfway
    expect(prog).toBeGreaterThan(total * 0.4);
    expect(prog).toBeLessThan(total * 0.6);
    expect(progressAlongM(0, 0.005, route) + remainingDistanceM(0, 0.005, route)).toBeCloseTo(total, 0);
  });
  it('off-course detection respects tolerance', () => {
    expect(isOffCourse(0, 0.005, route, 50)).toBe(false); // on the line
    expect(isOffCourse(0.002, 0.005, route, 50)).toBe(true); // ~222 m off
  });
  it('courseStatus reports fraction and flags', () => {
    const onAtEnd = courseStatus(0, 0.01, route, 50);
    expect(onAtEnd.fraction).toBeCloseTo(1, 1);
    expect(onAtEnd.offCourse).toBe(false);
    const off = courseStatus(0.003, 0.005, route, 50);
    expect(off.offCourse).toBe(true);
    expect(off.distanceToPathM).toBeGreaterThan(50);
  });
});
