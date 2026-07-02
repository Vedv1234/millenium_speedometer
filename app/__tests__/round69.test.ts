import { emptyRecordBook, tripRecordCandidates, mergeRecords, recordLabel, isTimeRecord } from '../src/records/book';
import type { RoutePoint, Trip } from '../src/types';

const pt = (t: number, lat: number, lon: number, speedMps = 10): RoutePoint => ({ t, lat, lon, speedMps, alt: null });
const trip = (over: Partial<Trip> = {}): Trip => ({
  id: 't1', startedUtc: '2026-06-10T08:00:00', endedUtc: '', durationMs: 0, distanceM: 8000,
  maxSpeedMps: 12, avgSpeedMps: 6, elevationGainM: 300, mode: 'run',
  route: Array.from({ length: 20 }, (_, i) => pt(i * 6000, i * 0.001, 0)), harshEvents: [], smoothnessScore: 100, ...over,
});

describe('record candidates', () => {
  it('includes computable distance times + max/distance/climb', () => {
    const cand = tripRecordCandidates(trip());
    expect(cand.maxSpeed).toBe(12);
    expect(cand.distance).toBe(8000);
    expect(cand.climb).toBe(300);
    // route ~2 km long → 1k time available, 5k not
    expect(cand['1k']).toBeGreaterThan(0);
    expect(cand['5k']).toBeUndefined();
  });
});

describe('merge records', () => {
  it('first trip sets all candidates as records', () => {
    const { book, improved } = mergeRecords(emptyRecordBook(), { '5k': 1500, maxSpeed: 10, distance: 5000 }, 't1', 'd1');
    expect(improved.sort()).toEqual(['5k', 'distance', 'maxSpeed']);
    expect(book['5k'].value).toBe(1500);
  });
  it('time records improve when lower, value records when higher', () => {
    const start = { book: { '5k': { value: 1500, tripId: 'a', date: 'd' }, maxSpeed: { value: 12, tripId: 'a', date: 'd' } }, improved: [] };
    const faster = mergeRecords(start.book, { '5k': 1400, maxSpeed: 11 }, 't2', 'd2');
    expect(faster.improved).toEqual(['5k']); // faster 5k beats; slower maxSpeed does not
    expect(faster.book['5k'].value).toBe(1400);
    const quicker = mergeRecords(start.book, { '5k': 1600, maxSpeed: 15 }, 't3', 'd3');
    expect(quicker.improved).toEqual(['maxSpeed']); // higher speed beats; slower 5k does not
  });
});

describe('labels', () => {
  it('time vs value classification + labels', () => {
    expect(isTimeRecord('5k')).toBe(true);
    expect(isTimeRecord('maxSpeed')).toBe(false);
    expect(recordLabel('half')).toMatch(/half/i);
    expect(recordLabel('climb')).toMatch(/climb/i);
  });
});
