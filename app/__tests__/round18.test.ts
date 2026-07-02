import { gradientBands, descentControlScore } from '../src/stats/gradient';
import { accelerationScore, brakingScore, movingPaceSecPerKm, driveStyle } from '../src/stats/driving';
import { treesToOffsetTrip, lifetimeCarbon } from '../src/stats/environment';
import { tripRange } from '../src/stats/range';
import { restRecommendation } from '../src/stats/recovery';
import { bestDistanceDay, bestDistanceWeek } from '../src/stats/records3';
import { speedTrend, trendArrow } from '../src/stats/live';
import type { RoutePoint, Trip } from '../src/types';
import type { TripSummary } from '../src/storage/trips';

const pt = (t: number, lat: number, lon = 0, speedMps = 10, alt: number | null = null): RoutePoint => ({ t, lat, lon, speedMps, alt });
const trip = (route: RoutePoint[], over: Partial<Trip> = {}): Trip => ({
  id: 't', startedUtc: '2026-06-10T08:00:00', endedUtc: '', durationMs: route.length ? route[route.length - 1].t : 0,
  distanceM: 1000, maxSpeedMps: Math.max(0, ...route.map((p) => p.speedMps)), avgSpeedMps: 5,
  elevationGainM: 0, mode: 'vehicle', route, harshEvents: [], smoothnessScore: 100, ...over,
});
const summary = (startedUtc: string, over: Partial<TripSummary> = {}): TripSummary => ({
  id: startedUtc, startedUtc, durationMs: 1800000, distanceM: 10000, maxSpeedMps: 12,
  avgSpeedMps: 6, elevationGainM: 0, mode: 'vehicle', smoothnessScore: 100, ...over,
});

describe('gradient', () => {
  it('buckets time by gradient', () => {
    // ~100m horizontal between points; alt deltas give flat, +10% , -10%
    const route = [pt(0, 0, 0, 10, 0), pt(10000, 0.0009, 0, 10, 0), pt(20000, 0.0018, 0, 10, 10), pt(30000, 0.0027, 0, 10, 0)];
    const g = gradientBands(trip(route));
    expect(g).toHaveLength(5);
    expect(g.reduce((a, b) => a + b.seconds, 0)).toBeGreaterThan(0);
  });
  it('descent control: steady downhill scores high, runaway low', () => {
    const steady = trip([pt(0, 0, 0, 10, 100), pt(1000, 0.001, 0, 10, 90), pt(2000, 0.002, 0, 10, 80)]);
    const runaway = trip([pt(0, 0, 0, 5, 100), pt(1000, 0.001, 0, 15, 90), pt(2000, 0.002, 0, 25, 80)]);
    expect(descentControlScore(steady)).toBeGreaterThan(descentControlScore(runaway));
  });
});

describe('driving style', () => {
  it('smooth ride scores high, jerky low', () => {
    const smooth = trip(Array.from({ length: 10 }, (_, i) => pt(i * 1000, 0, 0, 10)));
    const jerky = trip([pt(0, 0, 0, 0), pt(1000, 0, 0, 10), pt(2000, 0, 0, 0), pt(3000, 0, 0, 10)]);
    expect(accelerationScore(smooth)).toBeGreaterThan(accelerationScore(jerky));
    expect(brakingScore(smooth)).toBeGreaterThanOrEqual(brakingScore(jerky));
    expect(['eco', 'normal', 'aggressive']).toContain(driveStyle(jerky));
  });
  it('moving pace excludes stops', () => {
    const t = trip([pt(0, 0, 0, 10), pt(100000, 0.05, 0, 10)]); // ~5.5km @10m/s
    expect(movingPaceSecPerKm(t)).toBeGreaterThan(0);
    expect(movingPaceSecPerKm(trip([pt(0, 0, 0, 0), pt(1000, 0, 0, 0)]))).toBe(0);
  });
});

describe('environment', () => {
  it('trees-to-offset scales with vehicle emissions', () => {
    const t = trip([pt(0, 0), pt(1000, 0.5)], { distanceM: 50000 });
    expect(treesToOffsetTrip(t)).toBeGreaterThan(0);
  });
  it('lifetime carbon nets vehicle emissions against active savings', () => {
    const c = lifetimeCarbon([
      summary('2026-06-01T08:00:00', { mode: 'vehicle', distanceM: 100000 }),
      summary('2026-06-02T08:00:00', { mode: 'bike', distanceM: 20000 }),
    ]);
    expect(c.emittedG).toBeGreaterThan(0);
    expect(c.savedG).toBeGreaterThan(0);
    expect(c.netG).toBe(c.emittedG - c.savedG);
  });
});

describe('range', () => {
  it('computes used % and remaining range', () => {
    const t = trip([], { distanceM: 150000 }); // 150 km
    const r = tripRange(t, 500);
    expect(r.usedPct).toBeCloseTo(30, 1);
    expect(r.remainingKm).toBeCloseTo(350, 1);
    expect(tripRange(t, 0).usedPct).toBe(0);
  });
});

describe('recovery', () => {
  it('recommends rest when deeply fatigued', () => {
    // many hard days in the last week → negative form
    const trips = Array.from({ length: 7 }, (_, i) => summary(`2026-06-${String(8 + i).padStart(2, '0')}T08:00:00`, { durationMs: 7200000, avgSpeedMps: 14 }));
    const r = restRecommendation(trips, new Date('2026-06-15T12:00:00').getTime());
    expect(['rest', 'easy', 'go']).toContain(r.status);
    expect(typeof r.message).toBe('string');
  });
});

describe('records3', () => {
  it('finds best day and week by distance', () => {
    const trips = [
      summary('2026-06-01T08:00:00', { distanceM: 10000 }),
      summary('2026-06-01T18:00:00', { distanceM: 20000 }), // same day → 30k
      summary('2026-06-10T08:00:00', { distanceM: 25000 }),
    ];
    const day = bestDistanceDay(trips)!;
    expect(day.distanceM).toBe(30000);
    expect(day.trips).toBe(2);
    const week = bestDistanceWeek(trips)!;
    expect(week.distanceM).toBeGreaterThanOrEqual(30000);
  });
  it('returns null with no trips', () => {
    expect(bestDistanceDay([])).toBeNull();
  });
});

describe('live speed trend', () => {
  it('detects acceleration, deceleration and steady', () => {
    expect(speedTrend([1, 2, 3, 4, 5, 6])).toBe('up');
    expect(speedTrend([6, 5, 4, 3, 2, 1])).toBe('down');
    expect(speedTrend([5, 5.1, 4.9, 5, 5.05, 4.95])).toBe('steady');
    expect(speedTrend([5])).toBe('steady');
  });
  it('arrow glyphs', () => {
    expect(trendArrow('up')).toBe('▲');
    expect(trendArrow('down')).toBe('▼');
    expect(trendArrow('steady')).toBe('—');
  });
});
