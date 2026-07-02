import {
  tokenizeQuery, parseQuery, buildTripPredicate, filterTripsAdvanced, describeQuery,
} from '../src/stats/query';
import type { TripSummary } from '../src/storage/trips';

const opts = { units: 'kmh' as const };

const summary = (id: string, over: Partial<TripSummary> = {}): TripSummary => ({
  id, startedUtc: '2026-06-10T08:00:00', durationMs: 1800000, distanceM: 10000, maxSpeedMps: 12,
  avgSpeedMps: 6, elevationGainM: 50, mode: 'run', smoothnessScore: 90, ...over,
});

describe('tokenizeQuery', () => {
  it('keeps quoted phrases and negation together', () => {
    expect(tokenizeQuery('mode:run "long hill" -tag:commute fav')).toEqual([
      'mode:run', '"long hill"', '-tag:commute', 'fav',
    ]);
  });
});

describe('key filters', () => {
  const trips = [
    summary('a', { mode: 'run' }),
    summary('b', { mode: 'bike' }),
    summary('c', { mode: 'run', tags: ['commute'] }),
  ];
  it('mode:run', () => {
    expect(filterTripsAdvanced(trips, 'mode:run', opts).map((t) => t.id)).toEqual(['a', 'c']);
  });
  it('negated tag', () => {
    expect(filterTripsAdvanced(trips, 'mode:run -tag:commute', opts).map((t) => t.id)).toEqual(['a']);
  });
});

describe('numeric filters with unit conversion', () => {
  const trips = [
    summary('a', { distanceM: 5000 }),
    summary('b', { distanceM: 15000 }),
  ];
  it('dist>10 (km) keeps the 15km trip', () => {
    expect(filterTripsAdvanced(trips, 'dist>10', opts).map((t) => t.id)).toEqual(['b']);
  });
  it('dist>10 in mph units uses miles', () => {
    // 10 miles = 16093m, so neither qualifies
    expect(filterTripsAdvanced(trips, 'dist>10', { units: 'mph' }).map((t) => t.id)).toEqual([]);
  });
  it('score>=90 and rating', () => {
    const t = [summary('x', { smoothnessScore: 95, rating: 4 }), summary('y', { smoothnessScore: 80, rating: 2 })];
    expect(filterTripsAdvanced(t, 'score>=90 rating>=3', opts).map((p) => p.id)).toEqual(['x']);
  });
});

describe('date filters', () => {
  const trips = [
    summary('old', { startedUtc: '2026-01-01T08:00:00' }),
    summary('new', { startedUtc: '2026-06-01T08:00:00' }),
  ];
  it('after:', () => {
    expect(filterTripsAdvanced(trips, 'after:2026-03-01', opts).map((t) => t.id)).toEqual(['new']);
  });
  it('before:', () => {
    expect(filterTripsAdvanced(trips, 'before:2026-03-01', opts).map((t) => t.id)).toEqual(['old']);
  });
});

describe('flags + free text', () => {
  const trips = [
    summary('a', { favorite: true, note: 'great hill climb', tags: ['hills'] }),
    summary('b', { tags: [] }),
    summary('c', { tags: ['x'], name: 'Park loop' }),
  ];
  it('fav flag', () => {
    expect(filterTripsAdvanced(trips, 'fav', opts).map((t) => t.id)).toEqual(['a']);
  });
  it('untagged flag', () => {
    expect(filterTripsAdvanced(trips, 'untagged', opts).map((t) => t.id)).toEqual(['b']);
  });
  it('free text searches name and note', () => {
    expect(filterTripsAdvanced(trips, 'hill', opts).map((t) => t.id)).toEqual(['a']);
    expect(filterTripsAdvanced(trips, 'park', opts).map((t) => t.id)).toEqual(['c']);
  });
});

describe('parse warnings & describe', () => {
  it('flags unknown keys and bad dates', () => {
    const p = parseQuery('color:blue after:notadate', opts);
    expect(p.warnings.length).toBe(2);
  });
  it('describes the active filters', () => {
    const p = parseQuery('mode:run dist>10 fav', opts);
    expect(describeQuery(p)).toContain('mode=run');
    expect(describeQuery(p)).toContain('fav');
  });
  it('empty query matches everything', () => {
    const trips = [summary('a'), summary('b')];
    expect(filterTripsAdvanced(trips, '   ', opts).length).toBe(2);
    expect(buildTripPredicate(parseQuery('', opts))(summary('a'))).toBe(true);
  });
});
