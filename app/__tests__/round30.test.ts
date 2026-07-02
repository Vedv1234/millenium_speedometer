import { tripsToIcs } from '../src/export/icsBuild';
import { tripToJson } from '../src/trip/jsonExportBuild';
import { recencyWeightedAvgSpeed } from '../src/stats/recencyWeighted';
import { comebackDetection } from '../src/stats/comeback';
import { easyHardRatio } from '../src/stats/effortBalance';
import { projectedFitness } from '../src/stats/projectedFitness';
import { weeklyVolumeRamp } from '../src/stats/volumeRamp';
import { formatPaceOrSpeed } from '../src/utils/paceFormat';
import type { Trip, RoutePoint } from '../src/types';
import type { TripSummary } from '../src/storage/trips';

const summary = (id: string, over: Partial<TripSummary> = {}): TripSummary => ({
  id, startedUtc: '2026-06-10T08:00:00', durationMs: 1800000, distanceM: 10000, maxSpeedMps: 12,
  avgSpeedMps: 6, elevationGainM: 100, mode: 'run', smoothnessScore: 100, ...over,
});

describe('ICS export', () => {
  it('emits a VCALENDAR with one VEVENT per trip', () => {
    const ics = tripsToIcs([summary('a', { name: 'Run; fast', distanceM: 5000 })], 'kmh');
    expect(ics).toContain('BEGIN:VCALENDAR');
    expect(ics).toContain('BEGIN:VEVENT');
    expect(ics).toContain('Run\\; fast'); // semicolon escaped
    expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(1);
  });
});

describe('trip JSON', () => {
  it('serializes a versioned payload', () => {
    const route: RoutePoint[] = [{ t: 0, lat: 0, lon: 0, speedMps: 5, alt: null }];
    const trip: Trip = { id: 't', startedUtc: '', endedUtc: '', durationMs: 0, distanceM: 0, maxSpeedMps: 0, avgSpeedMps: 0, elevationGainM: 0, mode: 'run', route, harshEvents: [], smoothnessScore: 100 };
    const parsed = JSON.parse(tripToJson(trip));
    expect(parsed.format).toBe('millenium-speedometer/trip');
    expect(parsed.version).toBe(1);
    expect(parsed.trip.id).toBe('t');
  });
});

describe('recency-weighted speed', () => {
  it('weights recent trips more heavily', () => {
    const now = new Date('2026-06-30T00:00:00').getTime();
    const trips = [
      summary('old', { startedUtc: '2026-05-01T08:00:00', avgSpeedMps: 3 }),
      summary('new', { startedUtc: '2026-06-29T08:00:00', avgSpeedMps: 6 }),
    ];
    const w = recencyWeightedAvgSpeed(trips, 'run', 14, now);
    expect(w).toBeGreaterThan(4.5); // pulled toward the recent 6
    expect(recencyWeightedAvgSpeed([], 'run', 14, now)).toBe(0);
  });
});

describe('comeback detection', () => {
  it('flags a return after a long layoff', () => {
    const now = new Date('2026-06-15T12:00:00').getTime();
    const trips = [
      summary('back', { startedUtc: '2026-06-15T08:00:00' }),
      summary('old', { startedUtc: '2026-05-20T08:00:00' }), // 26 days earlier
    ];
    expect(comebackDetection(trips, 14, now).isComeback).toBe(true);
    // recent regular activity → not a comeback
    const reg = [summary('1', { startedUtc: '2026-06-15T08:00:00' }), summary('2', { startedUtc: '2026-06-13T08:00:00' })];
    expect(comebackDetection(reg, 14, now).isComeback).toBe(false);
  });
});

describe('easy/hard balance', () => {
  it('splits time into easy vs hard around the median', () => {
    const trips = [
      summary('1', { avgSpeedMps: 4, durationMs: 3600000 }),
      summary('2', { avgSpeedMps: 4, durationMs: 3600000 }),
      summary('3', { avgSpeedMps: 8, durationMs: 1800000 }),
    ];
    const eb = easyHardRatio(trips);
    expect(eb.easyPct + eb.hardPct).toBe(100);
    expect(eb.hardPct).toBeGreaterThan(0);
  });
});

describe('projected fitness & volume ramp', () => {
  const now = new Date('2026-06-15T12:00:00').getTime();
  it('projects fitness forward', () => {
    const trips = Array.from({ length: 6 }, (_, i) => summary(`t${i}`, { startedUtc: new Date(now - i * 2 * 86400000).toISOString(), distanceM: 10000 }));
    const pf = projectedFitness(trips, 28, now);
    expect(pf.days).toBe(28);
    expect(typeof pf.rising).toBe('boolean');
  });
  it('flags a fast weekly ramp', () => {
    const trips = [
      summary('a', { startedUtc: new Date(now - 1 * 86400000).toISOString(), distanceM: 30000 }),  // this week
      summary('b', { startedUtc: new Date(now - 10 * 86400000).toISOString(), distanceM: 10000 }), // last week
    ];
    const r = weeklyVolumeRamp(trips, now);
    expect(r.rampPct).toBeGreaterThan(10);
    expect(r.risky).toBe(true);
  });
});

describe('pace formatting', () => {
  it('shows pace for run/walk and speed otherwise', () => {
    expect(formatPaceOrSpeed(5, 'run', 'kmh', true)).toMatch(/\/km/);
    expect(formatPaceOrSpeed(5, 'bike', 'kmh', true)).toMatch(/km\/h/);
    expect(formatPaceOrSpeed(5, 'run', 'kmh', false)).toMatch(/km\/h/);
  });
});
