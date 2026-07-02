import { weekdayName, daysUntilWeekday, nextWeeklyTime, weeklyRecapText } from '../src/notify/weekly';
import type { TripSummary } from '../src/storage/trips';

const summary = (id: string, over: Partial<TripSummary> = {}): TripSummary => ({
  id, startedUtc: '2026-06-10T08:00:00', durationMs: 1800000, distanceM: 10000, maxSpeedMps: 12,
  avgSpeedMps: 6, elevationGainM: 0, mode: 'run', smoothnessScore: 100, ...over,
});

describe('weekday helpers', () => {
  it('names and wraps', () => {
    expect(weekdayName(0)).toBe('Sunday');
    expect(weekdayName(6)).toBe('Saturday');
    expect(weekdayName(7)).toBe('Sunday');
  });
  it('days until a weekday', () => {
    // 2026-06-15 is a Monday (getDay 1)
    const monNoon = new Date('2026-06-15T12:00:00').getTime();
    expect(daysUntilWeekday(1, monNoon)).toBe(0); // today
    expect(daysUntilWeekday(0, monNoon)).toBe(6); // next Sunday
    expect(daysUntilWeekday(3, monNoon)).toBe(2); // Wednesday
  });
});

describe('nextWeeklyTime', () => {
  it('today if the hour is still ahead, else next week', () => {
    const monMorning = new Date('2026-06-15T08:00:00').getTime(); // Monday 8am
    const t1 = new Date(nextWeeklyTime(1, 18, monMorning)); // Monday 6pm — today
    expect(t1.getDate()).toBe(15);
    expect(t1.getHours()).toBe(18);
    const t2 = new Date(nextWeeklyTime(1, 6, monMorning)); // Monday 6am — passed → +7
    expect(t2.getDate()).toBe(22);
  });
});

describe('weeklyRecapText', () => {
  it('summarizes the week or a fresh-start message', () => {
    const now = new Date('2026-06-15T12:00:00').getTime();
    const trips = [summary('a', { startedUtc: '2026-06-14T08:00:00', distanceM: 20000 })];
    const txt = weeklyRecapText(trips, 'kmh', now);
    expect(txt).toMatch(/1 trips/);
    expect(txt).toMatch(/km/);
    expect(weeklyRecapText([], 'kmh', now)).toMatch(/fresh start/i);
  });
});
