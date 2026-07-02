import { wBalanceSeries, minWBal, wBalDepletionPct, secondsBelowFraction, wbalSparkline, wbalLabel } from '../src/cycling/wbal';
import type { RoutePoint } from '../src/types';

// Flat route; control "power" indirectly via speed. cyclingPowerW grows with speed.
const pt = (t: number, speedMps: number): RoutePoint => ({ t, lat: 0, lon: 0, speedMps, alt: 0 });

describe('W′ balance', () => {
  it('depletes above CP and recovers below CP', () => {
    const cp = 200, wPrime = 20000;
    // Hard surge (high speed → high power) then easy spin.
    const route = [
      ...Array.from({ length: 20 }, (_, i) => pt(i * 1000, 14)),       // ~hard
      ...Array.from({ length: 40 }, (_, i) => pt((20 + i) * 1000, 3)), // easy recovery
    ];
    const series = wBalanceSeries(route, cp, wPrime, 80);
    expect(series[0]).toBe(wPrime);
    const low = minWBal(series);
    expect(low).toBeLessThan(wPrime); // depleted somewhat
    // after the easy section it should recover above the minimum
    expect(series[series.length - 1]).toBeGreaterThan(low);
  });
  it('never exceeds full W′ and reports depletion %', () => {
    const cp = 200, wPrime = 20000;
    const route = Array.from({ length: 30 }, (_, i) => pt(i * 1000, 16)); // sustained hard
    const series = wBalanceSeries(route, cp, wPrime, 80);
    expect(Math.max(...series)).toBeLessThanOrEqual(wPrime);
    expect(wBalDepletionPct(series, wPrime)).toBeGreaterThan(0);
    expect(wBalDepletionPct(series, wPrime)).toBeLessThanOrEqual(100);
  });
  it('counts near-empty time and gates on inputs', () => {
    const cp = 100, wPrime = 5000;
    const route = Array.from({ length: 30 }, (_, i) => pt(i * 1000, 18)); // very hard → drains
    const series = wBalanceSeries(route, cp, wPrime, 80);
    expect(secondsBelowFraction(route, series, wPrime, 0.25)).toBeGreaterThanOrEqual(0);
    expect(wBalanceSeries([], cp, wPrime)).toEqual([]);
    expect(wBalanceSeries(route, cp, 0)).toEqual([]);
  });
});

describe('helpers', () => {
  it('sparkline caps length; labels map by depletion', () => {
    const long = Array.from({ length: 100 }, (_, i) => i);
    expect(wbalSparkline(long, 24).length).toBeLessThanOrEqual(24);
    expect(wbalLabel(95)).toBe('fully drained');
    expect(wbalLabel(70)).toBe('heavily taxed');
    expect(wbalLabel(10)).toBe('light');
  });
});
