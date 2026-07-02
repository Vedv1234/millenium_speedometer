import { onThisDay, onThisDayStats, firstTripDate, daysSinceFirstTrip, membershipAnniversary, yearToDateDistanceM, yearOverYear } from '../src/history/onThisDay';
import type { TripSummary } from '../src/storage/trips';

const summary = (id: string, startedUtc: string, over: Partial<TripSummary> = {}): TripSummary => ({
  id, startedUtc, durationMs: 1800000, distanceM: 10000, maxSpeedMps: 12,
  avgSpeedMps: 6, elevationGainM: 0, mode: 'run', smoothnessScore: 100, ...over,
});
const now = new Date('2026-06-16T12:00:00').getTime();

describe('on this day', () => {
  const trips = [
    summary('a', '2024-06-16T08:00:00', { distanceM: 5000 }), // same date, prior year
    summary('b', '2023-06-16T08:00:00', { distanceM: 8000 }), // same date, older year
    summary('c', '2026-06-16T07:00:00'), // today (excluded — not a prior year)
    summary('d', '2025-06-15T08:00:00'), // different date
  ];
  it('returns same-date prior-year trips, newest year first', () => {
    const otd = onThisDay(trips, now);
    expect(otd.map((t) => t.id)).toEqual(['a', 'b']);
  });
  it('aggregates on-this-day stats', () => {
    expect(onThisDayStats(trips, now)).toEqual({ count: 2, distanceM: 13000 });
  });
});

describe('first trip & anniversary', () => {
  const trips = [summary('first', '2024-06-16T08:00:00'), summary('x', '2025-01-01T08:00:00')];
  it('first trip date and days since', () => {
    expect(firstTripDate(trips)).toBe(new Date('2024-06-16T08:00:00').getTime());
    expect(daysSinceFirstTrip(trips, now)).toBeGreaterThan(700);
    expect(firstTripDate([])).toBeNull();
  });
  it('anniversary fires N years after the first trip on the same date', () => {
    expect(membershipAnniversary(trips, now)).toBe(2); // 2024-06-16 → 2026-06-16
    const notToday = [summary('first', '2024-03-10T08:00:00')];
    expect(membershipAnniversary(notToday, now)).toBe(0);
  });
});

describe('year over year', () => {
  const trips = [
    summary('ty1', '2026-02-01T08:00:00', { distanceM: 20000 }),
    summary('ty2', '2026-06-10T08:00:00', { distanceM: 30000 }),
    summary('tyLate', '2026-09-01T08:00:00', { distanceM: 99000 }), // after today's day-of-year → excluded from YTD
    summary('ly1', '2025-03-01T08:00:00', { distanceM: 25000 }),
  ];
  it('YTD distance respects the day-of-year cutoff', () => {
    expect(yearToDateDistanceM(trips, 2026, now)).toBe(50000); // excludes the September trip
    expect(yearToDateDistanceM(trips, 2025, now)).toBe(25000);
  });
  it('year-over-year delta', () => {
    const yoy = yearOverYear(trips, now);
    expect(yoy.thisYearM).toBe(50000);
    expect(yoy.lastYearM).toBe(25000);
    expect(yoy.deltaPct).toBe(100);
  });
});
