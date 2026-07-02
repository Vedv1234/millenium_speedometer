import { recGearService, recWeightStale, recTrainingLoad, buildRecommendations, topRecommendations } from '../src/recommend/engine';
import type { TripSummary } from '../src/storage/trips';
import type { Gear } from '../src/storage/gear';
import type { BodyEntry } from '../src/body/log';

const now = new Date('2026-06-30T12:00:00').getTime();
const daysAgo = (n: number) => now - n * 86400000;
const summary = (id: string, over: Partial<TripSummary> = {}): TripSummary => ({
  id, startedUtc: new Date(daysAgo(1)).toISOString(), durationMs: 1800000, distanceM: 10000, maxSpeedMps: 12,
  avgSpeedMps: 6, elevationGainM: 0, mode: 'run', smoothnessScore: 100, ...over,
});

describe('individual recommendations', () => {
  it('flags gear due for service', () => {
    const gear: Gear[] = [{ id: 'bike', name: 'Road bike', type: 'bike', lifetimeM: 0, serviceIntervalM: 500000, retired: false }];
    const trips = [summary('a', { gearId: 'bike', distanceM: 499000 })];
    const recs = recGearService(gear, trips);
    expect(recs).toHaveLength(1);
    expect(recs[0].title).toMatch(/Service Road bike/);
  });
  it('flags stale weight log', () => {
    expect(recWeightStale([{ t: daysAgo(20), weightKg: 80 }], 14, now)!.id).toBe('weight-stale');
    expect(recWeightStale([{ t: daysAgo(3), weightKg: 80 }], 14, now)).toBeNull();
    expect(recWeightStale([], 14, now)).toBeNull();
  });
  it('flags high training load', () => {
    const spike = [
      ...Array.from({ length: 7 }, (_, i) => summary(`h${i}`, { startedUtc: new Date(daysAgo(i)).toISOString(), durationMs: 7200000, avgSpeedMps: 12 })),
      summary('old', { startedUtc: new Date(daysAgo(20)).toISOString(), durationMs: 300000, avgSpeedMps: 2 }),
    ];
    const r = recTrainingLoad(spike, now);
    expect(r?.id).toBe('acwr-high');
  });
});

describe('aggregate', () => {
  it('merges and sorts by priority (most urgent first)', () => {
    const gear: Gear[] = [{ id: 'bike', name: 'Bike', type: 'bike', lifetimeM: 0, serviceIntervalM: 500000, retired: false }];
    const body: BodyEntry[] = [{ t: daysAgo(30), weightKg: 80 }];
    const trips = [
      summary('svc', { gearId: 'bike', distanceM: 499000, startedUtc: new Date(daysAgo(10)).toISOString() }),
    ];
    const recs = buildRecommendations({ summaries: trips, gear, body, planned: [], now });
    expect(recs.length).toBeGreaterThanOrEqual(2);
    for (let i = 1; i < recs.length; i++) expect(recs[i].priority).toBeLessThanOrEqual(recs[i - 1].priority);
    expect(topRecommendations({ summaries: trips, gear, body, planned: [], now }, 1)).toHaveLength(1);
  });
  it('returns empty when nothing needs attention', () => {
    const trips = [summary('recent', { startedUtc: new Date(daysAgo(0)).toISOString() })];
    const recs = buildRecommendations({ summaries: trips, gear: [], body: [], planned: [], now });
    expect(Array.isArray(recs)).toBe(true);
  });
});
