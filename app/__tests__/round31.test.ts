import { toggleKey, isCollapsed } from '../src/state/collapseLogic';
import { bestMonth, averageTripStats, weekIntensityLevels, busiestStartHour } from '../src/stats/overview';
import type { TripSummary } from '../src/storage/trips';

const summary = (id: string, over: Partial<TripSummary> = {}): TripSummary => ({
  id, startedUtc: '2026-06-10T08:00:00', durationMs: 1800000, distanceM: 10000, maxSpeedMps: 12,
  avgSpeedMps: 6, elevationGainM: 100, mode: 'bike', smoothnessScore: 100, ...over,
});

describe('collapse logic', () => {
  it('toggles keys in/out of the set', () => {
    expect(toggleKey([], 'a')).toEqual(['a']);
    expect(toggleKey(['a', 'b'], 'a')).toEqual(['b']);
    expect(isCollapsed(['a'], 'a')).toBe(true);
    expect(isCollapsed(['a'], 'b')).toBe(false);
  });
});

describe('best month', () => {
  it('finds the highest-distance month', () => {
    const trips = [
      summary('1', { startedUtc: '2026-05-10T08:00:00', distanceM: 20000 }),
      summary('2', { startedUtc: '2026-06-10T08:00:00', distanceM: 30000 }),
      summary('3', { startedUtc: '2026-06-20T08:00:00', distanceM: 15000 }),
    ];
    const bm = bestMonth(trips)!;
    expect(bm.key).toBe('2026-06');
    expect(bm.distanceM).toBe(45000);
    expect(bm.label).toContain('Jun');
    expect(bestMonth([])).toBeNull();
  });
});

describe('average trip stats', () => {
  it('computes mean and median distance', () => {
    const trips = [summary('1', { distanceM: 5000 }), summary('2', { distanceM: 10000 }), summary('3', { distanceM: 30000 })];
    const a = averageTripStats(trips);
    expect(a.distanceM).toBe(15000);
    expect(a.medianDistanceM).toBe(10000);
  });
});

describe('week intensity levels', () => {
  it('maps recent daily distance to 0-4 levels with today last', () => {
    const now = new Date('2026-06-15T12:00:00').getTime();
    const trips = [
      summary('today', { startedUtc: '2026-06-15T08:00:00', distanceM: 20000 }),
      summary('old', { startedUtc: '2026-06-11T08:00:00', distanceM: 5000 }),
    ];
    const levels = weekIntensityLevels(trips, now);
    expect(levels).toHaveLength(7);
    expect(levels[6]).toBe(4); // today has the most → top level
    expect(levels[0]).toBe(0); // 7 days ago, no trip
  });
});

describe('busiest start hour', () => {
  it('finds the most common start hour', () => {
    const trips = [
      summary('1', { startedUtc: '2026-06-10T07:00:00' }),
      summary('2', { startedUtc: '2026-06-11T07:30:00' }),
      summary('3', { startedUtc: '2026-06-12T18:00:00' }),
    ];
    expect(busiestStartHour(trips)).toBe(7);
    expect(busiestStartHour([])).toBeNull();
  });
});
