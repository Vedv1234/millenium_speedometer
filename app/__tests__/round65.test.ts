import { courseElevationGainM, courseLossM, courseMaxGradePct, courseDifficultyScore, courseClimbCategory, courseElevationSparkline } from '../src/course/profile';
import { courseSplitTimes, nextSplitTargetSec } from '../src/course/splits';
import type { RoutePoint } from '../src/types';

// ~111 m per 0.001° lon; climb then descend.
const rp = (i: number, alt: number, t = i * 10000): RoutePoint => ({ t, lat: 0, lon: i * 0.001, speedMps: 11, alt });
const hilly: RoutePoint[] = [rp(0, 0), rp(1, 30), rp(2, 60), rp(3, 40), rp(4, 10)];

describe('course profile', () => {
  it('elevation gain/loss and max grade', () => {
    expect(courseElevationGainM(hilly)).toBe(60); // +30 +30
    expect(courseLossM(hilly)).toBe(50); // -20 -30
    expect(courseMaxGradePct(hilly)).toBeGreaterThan(0);
  });
  it('difficulty grows with climb density', () => {
    const flat = courseDifficultyScore(10000, 50);
    const climby = courseDifficultyScore(10000, 800);
    expect(climby).toBeGreaterThan(flat);
    expect(courseDifficultyScore(0, 100)).toBe(0);
  });
  it('climb category + sparkline', () => {
    expect(['none', '4', '3', '2', '1', 'HC']).toContain(courseClimbCategory(hilly, 444));
    const spark = courseElevationSparkline(hilly, 24);
    expect(spark).toEqual([0, 30, 60, 40, 10]);
  });
});

describe('course splits', () => {
  // ~1113 m total over 40 s (5 points × 10 s).
  const flat: RoutePoint[] = Array.from({ length: 11 }, (_, i) => rp(i, 0));
  it('PR split times at each km mark', () => {
    const splits = courseSplitTimes(flat, 500);
    expect(splits.length).toBeGreaterThanOrEqual(1);
    expect(splits[0].markM).toBe(500);
    expect(splits[0].elapsedSec).toBeGreaterThan(0);
    if (splits.length > 1) expect(splits[1].splitSec).toBeGreaterThan(0);
  });
  it('next split target ahead of current progress', () => {
    const t = nextSplitTargetSec(flat, 300, 500)!;
    expect(t.markM).toBe(500);
    expect(t.targetSec).toBeGreaterThan(0);
    expect(nextSplitTargetSec([rp(0, 0)], 0, 500)).toBeNull();
  });
});
