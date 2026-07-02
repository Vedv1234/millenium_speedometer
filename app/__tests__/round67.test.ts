import { distanceToStartM, bearingToStartDeg, atStart, startGuidance } from '../src/course/start';
import { reverseCourseRoute } from '../src/course/reverse';
import { canBuildTemplate, templateFromIntervals } from '../src/workout/fromTrip';
import type { RoutePoint } from '../src/types';
import type { IntervalSummary } from '../src/stats/intervals';

const rp = (t: number, lat: number, lon: number): RoutePoint => ({ t, lat, lon, speedMps: 5, alt: 10 + t / 1000 });
const route = [rp(0, 0, 0), rp(10000, 0, 0.001), rp(20000, 0, 0.002)];

describe('navigate to start', () => {
  it('distance and bearing to the start point', () => {
    expect(distanceToStartM(0, 0, route)).toBe(0);
    const d = distanceToStartM(0, 0.001, route); // ~111 m east of start
    expect(d).toBeGreaterThan(100);
    expect(d).toBeLessThan(125);
    // start is due west of a point to its east → bearing ~270
    expect(bearingToStartDeg(0, 0.001, route)).toBeGreaterThan(180);
  });
  it('atStart within radius; guidance fields', () => {
    expect(atStart(0, 0.0001, route, 30)).toBe(true);
    expect(atStart(0, 0.001, route, 30)).toBe(false);
    const g = startGuidance(0, 0.001, 90, route, 30);
    expect(g.atStart).toBe(false);
    expect(typeof g.compass).toBe('string');
    expect(typeof g.hint).toBe('string');
  });
});

describe('reverse course', () => {
  it('reverses points and keeps timestamps increasing', () => {
    const rev = reverseCourseRoute(route);
    expect(rev[0].lon).toBeCloseTo(0.002, 5); // original end first
    expect(rev[rev.length - 1].lon).toBeCloseTo(0, 5);
    for (let i = 1; i < rev.length; i++) expect(rev[i].t).toBeGreaterThan(rev[i - 1].t);
    // mirrored durations: total span preserved
    expect(rev[rev.length - 1].t - rev[0].t).toBe(20000);
  });
  it('handles tiny routes', () => {
    expect(reverseCourseRoute([rp(0, 0, 0)]).length).toBe(1);
  });
});

describe('intervals → template', () => {
  const iv: IntervalSummary = { reps: 5, avgWorkSec: 118.6, avgRestSec: 59.2, avgWorkSpeedMps: 5 };
  it('builds a template from detected intervals', () => {
    expect(canBuildTemplate(iv)).toBe(true);
    expect(canBuildTemplate({ reps: 1, avgWorkSec: 60, avgRestSec: 30, avgWorkSpeedMps: 4 })).toBe(false);
    const t = templateFromIntervals('Fartlek', iv);
    expect(t.reps).toBe(5);
    expect(t.hardSec).toBe(119);
    expect(t.easySec).toBe(59);
    expect(t.name).toBe('Fartlek');
  });
});
