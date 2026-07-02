import { surgeCount, sprintCount, climbDescentSpeedRatio, stopGoIndex, energyRateKcalPerHour, speedEntropy, timeAboveAvgSpeedPct, flowScore } from '../src/stats/effort3';
import { tripImpulse, loadTrend, fitnessSummary } from '../src/stats/loadTrend';
import { monthDistanceForecast, modeShare, monthlyTotals } from '../src/stats/forecast';
import type { RoutePoint, Trip } from '../src/types';
import type { TripSummary } from '../src/storage/trips';

const pt = (t: number, speedMps: number, alt: number | null = null): RoutePoint => ({ t, lat: 0, lon: 0, speedMps, alt });
const trip = (route: RoutePoint[], over: Partial<Trip> = {}): Trip => ({
  id: 't', startedUtc: '', endedUtc: '', durationMs: route.length ? route[route.length - 1].t : 0,
  distanceM: 1000, maxSpeedMps: Math.max(0, ...route.map((p) => p.speedMps)),
  avgSpeedMps: 5, elevationGainM: 0, mode: 'bike', route, harshEvents: [], smoothnessScore: 100, ...over,
});

const summary = (startedUtc: string, over: Partial<TripSummary> = {}): TripSummary => ({
  id: startedUtc, startedUtc, durationMs: 1800000, distanceM: 10000, maxSpeedMps: 12,
  avgSpeedMps: 6, elevationGainM: 0, mode: 'bike', smoothnessScore: 100, ...over,
});

describe('effort3 burst/flow metrics', () => {
  it('counts acceleration surges', () => {
    const t = trip([pt(0, 0), pt(1000, 3), pt(2000, 3), pt(3000, 7)]); // two +ve jumps >1.5
    expect(surgeCount(t)).toBe(2);
  });
  it('counts sprints reaching 90% of max after dropping below 70%', () => {
    const t = trip([pt(0, 10), pt(1000, 2), pt(2000, 10), pt(3000, 2), pt(4000, 10)]);
    expect(sprintCount(t)).toBe(3);
  });
  it('climb/descent speed ratio', () => {
    const t = trip([pt(0, 5, 0), pt(1000, 5, 10), pt(2000, 10, 0)]); // slow up, fast down
    const r = climbDescentSpeedRatio(t);
    expect(r).toBeGreaterThan(0);
    expect(r).toBeLessThan(1);
  });
  it('stop-go index counts stop->go cycles per km', () => {
    const t = trip([pt(0, 5), pt(1000, 0), pt(2000, 5), pt(3000, 0), pt(4000, 5)], { distanceM: 2000 });
    expect(stopGoIndex(t)).toBeCloseTo(1, 1); // 2 transitions / 2km
  });
  it('energy rate is kcal per hour', () => {
    const t = trip([pt(0, 5), pt(3600000, 5)], { mode: 'run', distanceM: 10000 });
    expect(energyRateKcalPerHour(t, 70)).toBeGreaterThan(0);
  });
  it('entropy: steady speed is more predictable than erratic', () => {
    const steady = trip([pt(0, 10), pt(1000, 10), pt(2000, 10), pt(3000, 10)]);
    const erratic = trip([pt(0, 1), pt(1000, 9), pt(2000, 3), pt(3000, 10)]);
    expect(speedEntropy(steady)).toBeGreaterThan(speedEntropy(erratic));
  });
  it('time above avg and flow are percentages', () => {
    const t = trip([pt(0, 4), pt(1000, 6), pt(2000, 6), pt(3000, 4)], { avgSpeedMps: 5 });
    expect(timeAboveAvgSpeedPct(t)).toBeGreaterThanOrEqual(0);
    expect(timeAboveAvgSpeedPct(t)).toBeLessThanOrEqual(100);
    expect(flowScore(t)).toBeGreaterThan(0);
  });
});

describe('loadTrend fitness model', () => {
  it('impulse scales with duration and intensity', () => {
    const short = summary('2026-06-01T08:00:00', { durationMs: 600000 });
    const long = summary('2026-06-01T08:00:00', { durationMs: 3600000 });
    expect(tripImpulse(long)).toBeGreaterThan(tripImpulse(short));
  });
  it('builds a daily CTL/ATL/TSB series', () => {
    const trips = [
      summary('2026-06-01T08:00:00'),
      summary('2026-06-05T08:00:00'),
      summary('2026-06-10T08:00:00'),
    ];
    const series = loadTrend(trips, new Date('2026-06-12T00:00:00').getTime());
    expect(series.length).toBeGreaterThan(0);
    const last = series[series.length - 1];
    expect(last.tsb).toBeCloseTo(last.ctl - last.atl, 1);
  });
  it('fitness summary returns latest snapshot', () => {
    const s = fitnessSummary([summary('2026-06-10T08:00:00')], new Date('2026-06-12T00:00:00').getTime());
    expect(s.fitness).toBeGreaterThanOrEqual(0);
    expect(fitnessSummary([], Date.now()).fitness).toBe(0);
  });
});

describe('forecast & composition', () => {
  it('projects month distance from pace', () => {
    const now = new Date('2026-06-10T12:00:00').getTime(); // 10 days in
    const f = monthDistanceForecast([summary('2026-06-05T08:00:00', { distanceM: 50000 })], now);
    expect(f.soFarM).toBe(50000);
    expect(f.daysInMonth).toBe(30);
    expect(f.projectedM).toBe(Math.round((50000 / 10) * 30));
  });
  it('mode share fractions sum to ~1', () => {
    const ms = modeShare([
      summary('2026-06-01T08:00:00', { mode: 'bike', distanceM: 30000 }),
      summary('2026-06-02T08:00:00', { mode: 'run', distanceM: 10000 }),
    ]);
    const total = ms.reduce((a, b) => a + b.fraction, 0);
    expect(total).toBeCloseTo(1, 2);
    expect(ms[0].mode).toBe('bike'); // largest first
  });
  it('monthly totals group by calendar month', () => {
    const mt = monthlyTotals([
      summary('2026-05-01T08:00:00', { distanceM: 5000 }),
      summary('2026-06-01T08:00:00', { distanceM: 8000 }),
      summary('2026-06-15T08:00:00', { distanceM: 2000 }),
    ]);
    expect(mt).toHaveLength(2);
    expect(mt[1].distanceM).toBe(10000); // June combined
  });
});
