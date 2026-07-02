import { relativeTimeLabel } from '../src/utils/relativeTime';
import { compactNumber, ordinal } from '../src/utils/numberFormat';
import { isValidHex, normalizeHex } from '../src/utils/hexColor';
import { compareTrips } from '../src/stats/tripCompare';
import { matchesQuery, filterTrips } from '../src/stats/search';
import { quickGlance } from '../src/stats/quickGlance';
import { modeActivity, bestTimeOfDay } from '../src/stats/modeActivity';
import type { TripSummary } from '../src/storage/trips';

const summary = (id: string, over: Partial<TripSummary> = {}): TripSummary => ({
  id, startedUtc: '2026-06-10T08:00:00', durationMs: 1800000, distanceM: 10000, maxSpeedMps: 12,
  avgSpeedMps: 6, elevationGainM: 100, mode: 'bike', smoothnessScore: 100, ...over,
});

describe('relativeTimeLabel', () => {
  const now = new Date('2026-06-15T12:00:00').getTime();
  it('formats minutes/hours/days', () => {
    expect(relativeTimeLabel(now - 30000, now)).toBe('just now');
    expect(relativeTimeLabel(now - 5 * 60000, now)).toBe('5m ago');
    expect(relativeTimeLabel(now - 3 * 3600000, now)).toBe('3h ago');
    expect(relativeTimeLabel(now - 26 * 3600000, now)).toBe('yesterday');
    expect(relativeTimeLabel(now - 3 * 86400000, now)).toBe('3d ago');
  });
});

describe('numberFormat', () => {
  it('compactNumber abbreviates', () => {
    expect(compactNumber(950)).toBe('950');
    expect(compactNumber(1500)).toBe('1.5k');
    expect(compactNumber(2_300_000)).toBe('2.3M');
  });
  it('ordinal', () => {
    expect(ordinal(1)).toBe('1st');
    expect(ordinal(2)).toBe('2nd');
    expect(ordinal(11)).toBe('11th');
    expect(ordinal(23)).toBe('23rd');
  });
});

describe('hexColor', () => {
  it('validates and normalizes', () => {
    expect(isValidHex('#ff8800')).toBe(true);
    expect(isValidHex('f80')).toBe(true);
    expect(isValidHex('nope')).toBe(false);
    expect(normalizeHex('f80')).toBe('#ff8800');
    expect(normalizeHex('#ABCDEF')).toBe('#abcdef');
    expect(normalizeHex('xyz')).toBeNull();
  });
});

describe('compareTrips', () => {
  it('labels winners and deltas', () => {
    const a = summary('a', { distanceM: 10000, avgSpeedMps: 5 });
    const b = summary('b', { distanceM: 15000, avgSpeedMps: 4 });
    const rows = compareTrips(a, b);
    const dist = rows.find((r) => r.label === 'Distance')!;
    const spd = rows.find((r) => r.label === 'Avg speed')!;
    expect(dist.winner).toBe('b');
    expect(dist.deltaPct).toBe(50);
    expect(spd.winner).toBe('a');
  });
});

describe('search', () => {
  const trips = [
    summary('1', { name: 'Morning commute', tags: ['work'], mode: 'bike' }),
    summary('2', { name: 'Evening run', tags: ['park'], mode: 'run' }),
  ];
  it('matches name, tag, mode with AND terms', () => {
    expect(matchesQuery(trips[0], 'commute')).toBe(true);
    expect(matchesQuery(trips[0], 'work bike')).toBe(true);
    expect(matchesQuery(trips[0], 'run')).toBe(false);
    expect(filterTrips(trips, 'run')).toHaveLength(1);
    expect(filterTrips(trips, '')).toHaveLength(2);
  });
});

describe('quickGlance', () => {
  it('summarizes today/week/streak/level', () => {
    const now = new Date('2026-06-15T12:00:00').getTime();
    const trips = [summary('a', { startedUtc: '2026-06-15T08:00:00', distanceM: 8000 })];
    const g = quickGlance(trips, now);
    expect(g.todayM).toBe(8000);
    expect(g.weekM).toBeGreaterThanOrEqual(8000);
    expect(g.level).toBeGreaterThanOrEqual(1);
  });
});

describe('modeActivity & bestTimeOfDay', () => {
  it('rolls up per mode and finds fastest time of day', () => {
    const trips = [
      summary('1', { mode: 'bike', distanceM: 20000, startedUtc: '2026-06-10T08:00:00', avgSpeedMps: 5 }),
      summary('2', { mode: 'run', distanceM: 5000, startedUtc: '2026-06-10T19:00:00', avgSpeedMps: 9 }),
    ];
    const ma = modeActivity(trips);
    expect(ma[0].mode).toBe('bike'); // most distance first
    expect(ma.find((m) => m.mode === 'run')!.trips).toBe(1);
    expect(bestTimeOfDay(trips)!.part).toBe('evening'); // run at 19:00 fastest
  });
});
