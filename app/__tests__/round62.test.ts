import { purgeExpired, daysUntilPurge, expiringCount, trashSummary, sortByDeleted, TrashEntry } from '../src/trash/model';
import type { Trip } from '../src/types';

const now = new Date('2026-06-30T12:00:00').getTime();
const daysAgo = (n: number) => now - n * 86400000;
const trip = (id: string, distanceM = 5000): Trip => ({
  id, startedUtc: '2026-06-10T08:00:00', endedUtc: '', durationMs: 600000, distanceM,
  maxSpeedMps: 6, avgSpeedMps: 5, elevationGainM: 0, mode: 'run', route: [], harshEvents: [], smoothnessScore: 100,
});
const entry = (id: string, deletedDaysAgo: number, distanceM = 5000): TrashEntry => ({ trip: trip(id, distanceM), deletedAt: daysAgo(deletedDaysAgo) });

describe('trash retention', () => {
  it('purges entries older than the window', () => {
    const entries = [entry('fresh', 5), entry('old', 40)];
    const kept = purgeExpired(entries, 30, now);
    expect(kept.map((e) => e.trip.id)).toEqual(['fresh']);
    expect(purgeExpired(entries, 0, now)).toEqual([]); // 0 days = purge all
  });
  it('days until purge counts down to 0', () => {
    expect(daysUntilPurge(entry('a', 0), 30, now)).toBe(30);
    expect(daysUntilPurge(entry('a', 29), 30, now)).toBe(1);
    expect(daysUntilPurge(entry('a', 40), 30, now)).toBe(0);
  });
  it('expiringCount within a window', () => {
    const entries = [entry('a', 28), entry('b', 10), entry('c', 29)];
    // retention 30 → a purges in 2d, c in 1d, b in 20d. Within 3 days: a & c.
    expect(expiringCount(entries, 30, 3, now)).toBe(2);
  });
});

describe('trash summary & sort', () => {
  it('summarizes count + distance', () => {
    const s = trashSummary([entry('a', 1, 3000), entry('b', 2, 7000)]);
    expect(s.count).toBe(2);
    expect(s.distanceM).toBe(10000);
  });
  it('sorts most-recently-deleted first', () => {
    const sorted = sortByDeleted([entry('old', 10), entry('new', 1)]);
    expect(sorted.map((e) => e.trip.id)).toEqual(['new', 'old']);
  });
});
