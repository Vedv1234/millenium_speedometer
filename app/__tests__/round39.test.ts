import { speedByWeather, speedBySurface, weatherImpact, bestConditions, averageFeeling, feelingByWeather, conditionCounts } from '../src/stats/conditions';
import type { TripSummary } from '../src/storage/trips';

const summary = (id: string, over: Partial<TripSummary> = {}): TripSummary => ({
  id, startedUtc: '2026-06-10T08:00:00', durationMs: 1800000, distanceM: 10000, maxSpeedMps: 12,
  avgSpeedMps: 6, elevationGainM: 0, mode: 'run', smoothnessScore: 100, ...over,
});

describe('speed by condition', () => {
  const trips = [
    summary('1', { weather: 'clear', surface: 'road', avgSpeedMps: 10 }),
    summary('2', { weather: 'clear', surface: 'road', avgSpeedMps: 8 }),
    summary('3', { weather: 'rain', surface: 'trail', avgSpeedMps: 4 }),
  ];
  it('averages speed per weather, fastest first', () => {
    const w = speedByWeather(trips);
    expect(w[0].key).toBe('clear');
    expect(w[0].avgMps).toBe(9);
    expect(w[0].trips).toBe(2);
  });
  it('averages speed per surface', () => {
    const s = speedBySurface(trips);
    expect(s.find((x) => x.key === 'trail')!.avgMps).toBe(4);
  });
  it('best conditions is the fastest weather', () => {
    expect(bestConditions(trips)!.key).toBe('clear');
    expect(bestConditions([])).toBeNull();
  });
});

describe('weather impact', () => {
  it('rain reads slower than overall', () => {
    const trips = [
      summary('1', { weather: 'clear', avgSpeedMps: 10 }),
      summary('2', { weather: 'clear', avgSpeedMps: 10 }),
      summary('3', { weather: 'rain', avgSpeedMps: 5 }),
    ];
    expect(weatherImpact(trips, 'rain')).toBeLessThan(0);
    expect(weatherImpact(trips, 'clear')).toBeGreaterThan(0);
    expect(weatherImpact(trips, 'snow')).toBe(0); // none logged
  });
});

describe('feeling', () => {
  it('average and by-weather, ignoring unrated', () => {
    const trips = [
      summary('1', { weather: 'clear', feeling: 5 }),
      summary('2', { weather: 'rain', feeling: 2 }),
      summary('3', { weather: 'rain', feeling: 4 }),
      summary('4'),
    ];
    expect(averageFeeling(trips)).toBeCloseTo((5 + 2 + 4) / 3, 1);
    const fbw = feelingByWeather(trips);
    expect(fbw.find((x) => x.weather === 'rain')!.avgFeeling).toBe(3);
  });
});

describe('condition counts', () => {
  it('counts trips per weather', () => {
    const trips = [summary('1', { weather: 'clear' }), summary('2', { weather: 'clear' }), summary('3', { weather: 'wind' })];
    const c = conditionCounts(trips);
    expect(c[0]).toEqual({ key: 'clear', count: 2 });
  });
});
