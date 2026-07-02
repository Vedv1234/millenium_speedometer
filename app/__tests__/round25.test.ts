import { compareToAverage, weekdayVsWeekend } from '../src/stats/comparisons';
import { tripHeadline } from '../src/stats/headline';
import { dayBreakdown, monthOverMonth } from '../src/stats/digest';
import { recentActivityStrip, regularityGrade } from '../src/stats/streakStrip';
import { funFacts } from '../src/stats/funFacts';
import { suggestNextGoal } from '../src/stats/nextGoal';
import { statsShareText } from '../src/stats/shareText';
import type { Trip, RoutePoint } from '../src/types';
import type { TripSummary } from '../src/storage/trips';

const summary = (id: string, over: Partial<TripSummary> = {}): TripSummary => ({
  id, startedUtc: '2026-06-10T08:00:00', durationMs: 1800000, distanceM: 10000, maxSpeedMps: 12,
  avgSpeedMps: 6, elevationGainM: 100, mode: 'bike', smoothnessScore: 100, ...over,
});
const trip = (over: Partial<Trip> = {}): Trip => ({
  id: 't', startedUtc: '2026-06-10T08:00:00', endedUtc: '', durationMs: 3600000, distanceM: 20000,
  maxSpeedMps: 14, avgSpeedMps: 8, elevationGainM: 300, mode: 'bike', route: [] as RoutePoint[],
  harshEvents: [], smoothnessScore: 90, ...over,
});

describe('comparisons', () => {
  it('expresses a trip vs personal average in %', () => {
    const t = summary('t', { distanceM: 20000, avgSpeedMps: 6 });
    const others = [summary('a', { distanceM: 10000, avgSpeedMps: 6 }), summary('b', { distanceM: 10000, avgSpeedMps: 6 })];
    const c = compareToAverage(t, [...others, t]);
    expect(c.distancePct).toBe(100); // 20k vs 10k avg of others
    expect(c.speedPct).toBe(0);
  });
  it('splits weekday vs weekend', () => {
    const ww = weekdayVsWeekend([
      summary('mon', { startedUtc: '2026-06-15T08:00:00', distanceM: 5000 }), // Monday
      summary('sat', { startedUtc: '2026-06-13T08:00:00', distanceM: 8000 }), // Saturday
    ]);
    expect(ww.weekday.distanceM).toBe(5000);
    expect(ww.weekend.distanceM).toBe(8000);
  });
});

describe('headline', () => {
  it('builds a one-line summary with climb', () => {
    const h = tripHeadline(trip(), 'kmh');
    expect(h).toContain('20.0 km');
    expect(h).toContain('km/h avg');
    expect(h).toContain('300 m climb');
  });
});

describe('digest', () => {
  it('day breakdown sums today only', () => {
    const now = new Date('2026-06-15T20:00:00').getTime();
    const trips = [
      summary('a', { startedUtc: '2026-06-15T08:00:00', distanceM: 5000 }),
      summary('b', { startedUtc: '2026-06-15T18:00:00', distanceM: 3000 }),
      summary('c', { startedUtc: '2026-06-14T08:00:00', distanceM: 9000 }),
    ];
    const d = dayBreakdown(trips, now);
    expect(d.trips).toBe(2);
    expect(d.distanceM).toBe(8000);
  });
  it('month over month delta', () => {
    const now = new Date('2026-06-15T00:00:00').getTime();
    const trips = [
      summary('a', { startedUtc: '2026-06-05T08:00:00', distanceM: 20000 }),
      summary('b', { startedUtc: '2026-05-05T08:00:00', distanceM: 10000 }),
    ];
    const mom = monthOverMonth(trips, now);
    expect(mom.thisMonthM).toBe(20000);
    expect(mom.lastMonthM).toBe(10000);
    expect(mom.deltaPct).toBe(100);
  });
});

describe('activity strip & regularity', () => {
  const now = new Date('2026-06-15T12:00:00').getTime();
  it('marks active days in the strip', () => {
    const strip = recentActivityStrip([summary('a', { startedUtc: '2026-06-15T08:00:00' })], 7, now);
    expect(strip).toHaveLength(7);
    expect(strip[strip.length - 1]).toBe(true); // today
  });
  it('grades regularity by active weeks', () => {
    const trips = [
      summary('w0', { startedUtc: new Date(now - 1 * 86400000).toISOString() }),
      summary('w1', { startedUtc: new Date(now - 8 * 86400000).toISOString() }),
    ];
    const rg = regularityGrade(trips, now);
    expect(rg.activeWeeks).toBe(2);
    expect(rg.grade).toBe('C');
  });
});

describe('fun facts & next goal', () => {
  it('produces facts scaling with totals', () => {
    const trips = [summary('a', { distanceM: 100000, elevationGainM: 9000, maxSpeedMps: 15 })];
    const facts = funFacts(trips);
    expect(facts.length).toBeGreaterThan(0);
    expect(facts.join(' ')).toMatch(/Everest/);
  });
  it('suggests a stretch goal above the longest trip', () => {
    const g = suggestNextGoal([summary('a', { distanceM: 8000 })])!;
    expect(g.targetKm).toBeGreaterThan(8);
    expect(suggestNextGoal([])).toBeNull();
  });
});

describe('share text', () => {
  it('summarises lifetime stats', () => {
    const txt = statsShareText([summary('a', { distanceM: 10000 })], 'kmh');
    expect(txt).toMatch(/trips/);
    expect(statsShareText([], 'kmh')).toMatch(/No trips/);
  });
});
