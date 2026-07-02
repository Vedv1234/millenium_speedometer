import { yearInReview } from '../src/stats/yearReview';
import { typicalSpeedByMode, estimateTimeForDistance } from '../src/stats/planning';
import { speedTrendSlope, rollingAvgSpeedSeries } from '../src/stats/trends';
import { weeklyActiveMinutes, activeMinutesGoalPct } from '../src/stats/activeMinutes';
import { tripHilliness, hillinessRank } from '../src/stats/hilliness';
import { weekdayHourMatrix } from '../src/stats/activityMatrix';
import { recordTimeline } from '../src/stats/prTimeline';
import { tripOfTheWeek } from '../src/stats/highlight';
import { summariesToCsv } from '../src/stats/summaryCsvBuild';
import type { TripSummary } from '../src/storage/trips';

const summary = (startedUtc: string, over: Partial<TripSummary> = {}): TripSummary => ({
  id: startedUtc, startedUtc, durationMs: 1800000, distanceM: 10000, maxSpeedMps: 12,
  avgSpeedMps: 6, elevationGainM: 100, mode: 'bike', smoothnessScore: 100, ...over,
});

describe('year in review', () => {
  it('aggregates a calendar year', () => {
    const trips = [
      summary('2026-01-05T08:00:00', { distanceM: 20000, maxSpeedMps: 10 }),
      summary('2026-03-05T08:00:00', { distanceM: 30000, maxSpeedMps: 15, mode: 'bike' }),
      summary('2025-06-05T08:00:00', { distanceM: 99999 }), // different year, excluded
    ];
    const yr = yearInReview(trips, 2026);
    expect(yr.trips).toBe(2);
    expect(yr.distanceM).toBe(50000);
    expect(yr.topSpeedMps).toBe(15);
    expect(yr.busiestMonth).toBe('Mar');
    expect(yr.favoriteMode).toBe('bike');
  });
  it('handles an empty year', () => {
    expect(yearInReview([], 2026).trips).toBe(0);
  });
});

describe('planning', () => {
  it('typical speed is the median per mode', () => {
    const trips = [
      summary('2026-06-01T08:00:00', { mode: 'run', avgSpeedMps: 3 }),
      summary('2026-06-02T08:00:00', { mode: 'run', avgSpeedMps: 4 }),
      summary('2026-06-03T08:00:00', { mode: 'run', avgSpeedMps: 5 }),
    ];
    expect(typicalSpeedByMode(trips).run).toBe(4);
  });
  it('estimates time from typical pace', () => {
    const trips = [summary('2026-06-01T08:00:00', { mode: 'bike', avgSpeedMps: 5 })];
    expect(estimateTimeForDistance(trips, 'bike', 10)).toBe(2000000); // 10km / 5mps = 2000s
    expect(estimateTimeForDistance(trips, 'run', 10)).toBeNull();
  });
});

describe('trends', () => {
  it('detects improving avg speed', () => {
    const trips = Array.from({ length: 6 }, (_, i) => summary(`2026-06-0${i + 1}T08:00:00`, { mode: 'run', avgSpeedMps: 3 + i * 0.5 }));
    const tr = speedTrendSlope(trips, 'run');
    expect(tr.direction).toBe('improving');
    expect(tr.slopeMpsPerDay).toBeGreaterThan(0);
  });
  it('rolling avg has one entry per trip', () => {
    const trips = Array.from({ length: 5 }, (_, i) => summary(`2026-06-0${i + 1}T08:00:00`, { avgSpeedMps: 5 + i }));
    expect(rollingAvgSpeedSeries(trips, 30)).toHaveLength(5);
  });
});

describe('active minutes', () => {
  it('counts active-mode minutes this week and goal fraction', () => {
    const now = new Date('2026-06-15T12:00:00').getTime();
    const trips = [
      summary('2026-06-14T08:00:00', { mode: 'run', durationMs: 3600000 }), // 60 min
      summary('2026-06-13T08:00:00', { mode: 'vehicle', durationMs: 3600000 }), // excluded
    ];
    expect(weeklyActiveMinutes(trips, now)).toBe(60);
    expect(activeMinutesGoalPct(trips, 150, now)).toBeCloseTo(0.4, 2);
  });
});

describe('hilliness', () => {
  it('computes m/km and percentile rank', () => {
    expect(tripHilliness({ elevationGainM: 500, distanceM: 10000 })).toBe(50);
    const others = [
      summary('a', { elevationGainM: 10, distanceM: 10000 }),
      summary('b', { elevationGainM: 100, distanceM: 10000 }),
    ];
    const hilly = summary('c', { elevationGainM: 1000, distanceM: 10000 });
    expect(hillinessRank(hilly, [...others, hilly])).toBeGreaterThanOrEqual(66);
  });
});

describe('activity matrix', () => {
  it('places a trip in the right weekday/slot', () => {
    const m = weekdayHourMatrix([summary('2026-06-15T09:00:00')]); // Mon 09:00 → row0, col2 (8-12)
    expect(m.counts[0][2]).toBe(1);
    expect(m.max).toBe(1);
  });
});

describe('record timeline', () => {
  it('lists the trip that set each all-time record with its date', () => {
    const trips = [
      summary('2026-06-01T08:00:00', { distanceM: 10000, maxSpeedMps: 10 }),
      summary('2026-06-10T08:00:00', { distanceM: 50000, maxSpeedMps: 8 }),
      summary('2026-06-20T08:00:00', { distanceM: 20000, maxSpeedMps: 20 }),
    ];
    const tl = recordTimeline(trips);
    const dist = tl.find((e) => e.category === 'distance')!;
    const spd = tl.find((e) => e.category === 'topSpeed')!;
    expect(dist.value).toBe(50000);
    expect(new Date(dist.date).getDate()).toBe(10);
    expect(spd.value).toBe(20);
  });
});

describe('highlight & csv', () => {
  it('picks a standout trip of the week', () => {
    const now = new Date('2026-06-15T12:00:00').getTime();
    const trips = [
      summary('2026-06-14T08:00:00', { distanceM: 5000, elevationGainM: 50, maxSpeedMps: 8 }),
      summary('2026-06-13T08:00:00', { distanceM: 60000, elevationGainM: 1000, maxSpeedMps: 18 }),
    ];
    expect(tripOfTheWeek(trips, now)!.distanceM).toBe(60000);
    expect(tripOfTheWeek([], now)).toBeNull();
  });
  it('builds CSV with a header and a row per trip', () => {
    const csv = summariesToCsv([summary('2026-06-01T08:00:00', { name: 'Hill, loop' })]);
    const lines = csv.split('\n');
    expect(lines[0]).toContain('distance_m');
    expect(lines).toHaveLength(2);
    expect(lines[1]).toContain('"Hill, loop"'); // comma escaped
  });
});
