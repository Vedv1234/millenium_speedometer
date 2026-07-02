import { isValidPin, hashPin, verifyPin } from '../src/privacy/pin';
import { partitionByRetention, retentionSummary } from '../src/data/retention';
import { redactCoordinates, stripPersonalFields } from '../src/privacy/redact';
import type { RoutePoint, Trip } from '../src/types';
import type { TripSummary } from '../src/storage/trips';

const pt = (t: number, lat: number, lon: number): RoutePoint => ({ t, lat, lon, speedMps: 5, alt: 100 });
const trip = (over: Partial<Trip> = {}): Trip => ({
  id: 't', startedUtc: '2026-06-10T08:00:00', endedUtc: '', durationMs: 1000, distanceM: 100,
  maxSpeedMps: 5, avgSpeedMps: 5, elevationGainM: 0, mode: 'run',
  route: [pt(0, 51.5, -0.12), pt(1000, 51.51, -0.13)], harshEvents: [], smoothnessScore: 100,
  name: 'Secret route', note: 'private', tags: ['home'], ...over,
});
const summary = (id: string, over: Partial<TripSummary> = {}): TripSummary => ({
  id, startedUtc: '2026-06-10T08:00:00', durationMs: 1800000, distanceM: 10000, maxSpeedMps: 12,
  avgSpeedMps: 6, elevationGainM: 0, mode: 'bike', smoothnessScore: 100, ...over,
});

describe('PIN', () => {
  it('validates format', () => {
    expect(isValidPin('1234')).toBe(true);
    expect(isValidPin('123')).toBe(false);
    expect(isValidPin('123456789')).toBe(false);
    expect(isValidPin('12ab')).toBe(false);
  });
  it('hashes and verifies', () => {
    const h = hashPin('4815');
    expect(h).not.toBe('4815');
    expect(verifyPin('4815', h)).toBe(true);
    expect(verifyPin('0000', h)).toBe(false);
  });
});

describe('retention', () => {
  const now = new Date('2026-06-15T12:00:00').getTime();
  it('prunes by age', () => {
    const trips = [
      summary('old', { startedUtc: '2026-01-01T08:00:00' }),
      summary('new', { startedUtc: '2026-06-14T08:00:00' }),
    ];
    const { keep, prune } = partitionByRetention(trips, { maxAgeDays: 90, maxCount: 0 }, now);
    expect(prune.map((t) => t.id)).toEqual(['old']);
    expect(keep.map((t) => t.id)).toEqual(['new']);
  });
  it('prunes by count keeping newest', () => {
    const trips = [
      summary('a', { startedUtc: '2026-06-10T08:00:00' }),
      summary('b', { startedUtc: '2026-06-12T08:00:00' }),
      summary('c', { startedUtc: '2026-06-14T08:00:00' }),
    ];
    const { keep, prune } = partitionByRetention(trips, { maxAgeDays: 0, maxCount: 2 }, now);
    expect(keep.map((t) => t.id).sort()).toEqual(['b', 'c']);
    expect(prune.map((t) => t.id)).toEqual(['a']);
    expect(retentionSummary(prune).count).toBe(1);
  });
});

describe('redaction', () => {
  it('zeroes coordinates but keeps timing/speed', () => {
    const r = redactCoordinates(trip());
    expect(r.route.every((p) => p.lat === 0 && p.lon === 0 && p.alt === null)).toBe(true);
    expect(r.route[1].speedMps).toBe(5);
    expect(r.route[1].t).toBe(1000);
  });
  it('does not mutate the original', () => {
    const t = trip();
    redactCoordinates(t);
    expect(t.route[0].lat).toBeCloseTo(51.5, 3);
  });
  it('strips personal fields', () => {
    const s = stripPersonalFields(trip()) as Trip & { note?: string };
    expect(s.name).toBeUndefined();
    expect(s.note).toBeUndefined();
    expect(s.tags).toBeUndefined();
    expect(s.distanceM).toBe(100); // non-personal stats retained
  });
});
