import { matchesFilter, applyCollection, collectionStats, describeSpec, presetCollections } from '../src/collections/filter';
import type { TripSummary } from '../src/storage/trips';

const summary = (id: string, over: Partial<TripSummary> = {}): TripSummary => ({
  id, startedUtc: '2026-06-10T08:00:00', durationMs: 600000, distanceM: 5000, maxSpeedMps: 12,
  avgSpeedMps: 6, elevationGainM: 0, mode: 'run', smoothnessScore: 100, ...over,
});

const trips = [
  summary('a', { mode: 'bike', distanceM: 60000, favorite: true, tags: ['commute'] }),
  summary('b', { mode: 'run', distanceM: 4000, weather: 'rain' }),
  summary('c', { mode: 'bike', distanceM: 10000, tags: ['commute'] }),
];

describe('matchesFilter', () => {
  it('matches on each present criterion (AND)', () => {
    expect(matchesFilter(trips[0], { mode: 'bike' })).toBe(true);
    expect(matchesFilter(trips[0], { mode: 'run' })).toBe(false);
    expect(matchesFilter(trips[0], { minKm: 40 })).toBe(true);
    expect(matchesFilter(trips[1], { minKm: 40 })).toBe(false);
    expect(matchesFilter(trips[0], { tag: 'commute', favorite: true })).toBe(true);
    expect(matchesFilter(trips[2], { favorite: true })).toBe(false);
    expect(matchesFilter(trips[1], { weather: 'rain' })).toBe(true);
    expect(matchesFilter(trips[0], { maxKm: 5 })).toBe(false);
  });
  it('empty spec matches everything', () => {
    expect(applyCollection(trips, {})).toHaveLength(3);
  });
});

describe('applyCollection & stats', () => {
  it('filters and aggregates', () => {
    const bikes = applyCollection(trips, { mode: 'bike' });
    expect(bikes.map((t) => t.id).sort()).toEqual(['a', 'c']);
    const s = collectionStats(trips, { mode: 'bike' });
    expect(s.count).toBe(2);
    expect(s.distanceM).toBe(70000);
  });
});

describe('describe & presets', () => {
  it('describes a spec readably', () => {
    expect(describeSpec({ mode: 'bike', minKm: 40 })).toContain('bike');
    expect(describeSpec({ minKm: 40 })).toContain('≥40 km');
    expect(describeSpec({})).toBe('all trips');
  });
  it('presets are valid filter specs', () => {
    const presets = presetCollections();
    expect(presets.length).toBeGreaterThanOrEqual(4);
    expect(applyCollection(trips, presets.find((p) => p.name === 'Long rides')!.spec)).toHaveLength(1);
  });
});
