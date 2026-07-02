import { relativeLuminance, contrastRatio, meetsAA, bestTextOn } from '../src/a11y/contrast';
import { colorBlindAccents, safeZoneColors } from '../src/a11y/palettes';
import { dailyTip, contextualTips } from '../src/tips/tips';
import { weeklyRecap } from '../src/stats/recap';
import { suggestMerges } from '../src/trip/mergeSuggest';
import type { TripSummary } from '../src/storage/trips';

const summary = (id: string, over: Partial<TripSummary> = {}): TripSummary => ({
  id, startedUtc: '2026-06-10T08:00:00', durationMs: 1800000, distanceM: 10000, maxSpeedMps: 12,
  avgSpeedMps: 6, elevationGainM: 100, mode: 'bike', smoothnessScore: 100, ...over,
});

describe('contrast', () => {
  it('black/white have maximum contrast', () => {
    expect(contrastRatio('#000000', '#ffffff')).toBeCloseTo(21, 0);
    expect(relativeLuminance('#ffffff')).toBeCloseTo(1, 2);
    expect(meetsAA(21)).toBe(true);
    expect(meetsAA(2)).toBe(false);
  });
  it('picks legible text colour', () => {
    expect(bestTextOn('#000000')).toBe('#ffffff');
    expect(bestTextOn('#ffffff')).toBe('#000000');
  });
});

describe('palettes', () => {
  it('returns distinct accent sets per mode', () => {
    expect(colorBlindAccents('none')).toHaveLength(5);
    expect(colorBlindAccents('deuteranopia')[0]).not.toBe(colorBlindAccents('none')[0]);
    const z = safeZoneColors('deuteranopia');
    expect(z.ok).not.toBe(z.red);
  });
});

describe('tips', () => {
  it('daily tip is deterministic per seed', () => {
    expect(dailyTip(0)).toBe(dailyTip(0));
    expect(typeof dailyTip(3)).toBe('string');
  });
  it('contextual tips adapt to data', () => {
    expect(contextualTips([]).length).toBeGreaterThan(0);
    const untagged = Array.from({ length: 10 }, (_, i) => summary(`t${i}`, { tags: [] }));
    expect(contextualTips(untagged, new Date('2026-06-10T09:00:00').getTime()).join(' ')).toMatch(/Tag/);
  });
});

describe('weekly recap', () => {
  it('aggregates the last 7 days and compares to the prior week', () => {
    const now = new Date('2026-06-15T12:00:00').getTime();
    const trips = [
      summary('a', { startedUtc: '2026-06-14T08:00:00', distanceM: 20000 }),
      summary('b', { startedUtc: '2026-06-07T08:00:00', distanceM: 10000 }), // prior week
    ];
    const r = weeklyRecap(trips, now);
    expect(r.trips).toBe(1);
    expect(r.distanceM).toBe(20000);
    expect(r.vsPriorWeekPct).toBe(100);
    expect(r.bestTrip!.distanceM).toBe(20000);
  });
});

describe('merge suggestions', () => {
  it('flags consecutive same-mode trips with a small gap', () => {
    // trip a ends at 08:30; trip b starts 08:35 (5 min gap)
    const trips = [
      summary('a', { startedUtc: '2026-06-10T08:00:00', durationMs: 1800000, mode: 'bike' }),
      summary('b', { startedUtc: '2026-06-10T08:35:00', durationMs: 600000, mode: 'bike' }),
      summary('c', { startedUtc: '2026-06-10T12:00:00', durationMs: 600000, mode: 'bike' }), // far → no
    ];
    const s = suggestMerges(trips, 10);
    expect(s).toHaveLength(1);
    expect(s[0]).toMatchObject({ earlierId: 'a', laterId: 'b' });
    expect(s[0].gapMin).toBeCloseTo(5, 0);
  });
  it('ignores different modes', () => {
    const trips = [
      summary('a', { startedUtc: '2026-06-10T08:00:00', durationMs: 600000, mode: 'bike' }),
      summary('b', { startedUtc: '2026-06-10T08:12:00', durationMs: 600000, mode: 'run' }),
    ];
    expect(suggestMerges(trips, 10)).toHaveLength(0);
  });
});
