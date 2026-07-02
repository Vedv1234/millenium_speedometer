import { tripQualityFlags, isAnomalous, anomalousTrips, dataHealthScore, qualityBreakdown, modePlausibleMaxMps, flagLabel } from '../src/quality/anomaly';
import type { TripSummary } from '../src/storage/trips';

const summary = (id: string, over: Partial<TripSummary> = {}): TripSummary => ({
  id, startedUtc: '2026-06-10T08:00:00', durationMs: 1800000, distanceM: 10000, maxSpeedMps: 4,
  avgSpeedMps: 3, elevationGainM: 0, mode: 'run', smoothnessScore: 100, ...over,
});

describe('quality flags', () => {
  it('clean trip has no flags', () => {
    expect(tripQualityFlags(summary('ok'))).toEqual([]);
    expect(isAnomalous(summary('ok'))).toBe(false);
  });
  it('detects max < avg', () => {
    expect(tripQualityFlags(summary('x', { maxSpeedMps: 2, avgSpeedMps: 5 }))).toContain('max-below-avg');
  });
  it('detects implausible top/avg speed for the mode', () => {
    expect(tripQualityFlags(summary('x', { mode: 'run', maxSpeedMps: 20, avgSpeedMps: 3 }))).toContain('implausible-max');
    expect(tripQualityFlags(summary('x', { mode: 'walk', maxSpeedMps: 4, avgSpeedMps: 5 }))).toContain('implausible-avg');
  });
  it('detects zero distance and no duration', () => {
    expect(tripQualityFlags(summary('x', { distanceM: 0, durationMs: 120000 }))).toContain('zero-distance');
    expect(tripQualityFlags(summary('x', { durationMs: 0 }))).toContain('no-duration');
  });
  it('mode ceilings increase by mode', () => {
    expect(modePlausibleMaxMps('walk')).toBeLessThan(modePlausibleMaxMps('bike'));
    expect(modePlausibleMaxMps('bike')).toBeLessThan(modePlausibleMaxMps('vehicle'));
    expect(typeof flagLabel('implausible-max')).toBe('string');
  });
});

describe('aggregate quality', () => {
  const trips = [
    summary('clean1'),
    summary('clean2'),
    summary('bad', { mode: 'run', maxSpeedMps: 30, avgSpeedMps: 3 }), // implausible-max
  ];
  it('health score is % clean', () => {
    expect(dataHealthScore(trips)).toBe(67); // 2 of 3
    expect(dataHealthScore([])).toBe(100);
  });
  it('lists anomalous trips with flags and a breakdown', () => {
    const a = anomalousTrips(trips);
    expect(a).toHaveLength(1);
    expect(a[0].trip.id).toBe('bad');
    const bd = qualityBreakdown(trips);
    expect(bd[0]).toEqual({ flag: 'implausible-max', count: 1 });
  });
});
