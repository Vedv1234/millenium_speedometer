import { tripReportMarkdown, lifetimeReportMarkdown, periodReportMarkdown } from '../src/report/markdown';
import { feelingByMode, feelingByDistanceBand, enjoymentInsights } from '../src/stats/enjoyment';
import type { Trip, RoutePoint, Waypoint } from '../src/types';
import type { TripSummary } from '../src/storage/trips';

const pt = (t: number): RoutePoint => ({ t, lat: 0, lon: 0, speedMps: 5, alt: null });
const trip = (over: Partial<Trip> = {}): Trip => ({
  id: 't', startedUtc: '2026-06-10T08:00:00', endedUtc: '', durationMs: 1500000, distanceM: 5000,
  maxSpeedMps: 6, avgSpeedMps: 3.3, elevationGainM: 120, mode: 'run', route: [pt(0), pt(1500000)],
  harshEvents: [], smoothnessScore: 90, ...over,
});
const summary = (id: string, over: Partial<TripSummary> = {}): TripSummary => ({
  id, startedUtc: '2026-06-10T08:00:00', durationMs: 1800000, distanceM: 10000, maxSpeedMps: 12,
  avgSpeedMps: 6, elevationGainM: 100, mode: 'bike', smoothnessScore: 100, ...over,
});

describe('markdown reports', () => {
  it('trip report includes headings, metrics, conditions and waypoints', () => {
    const wps: Waypoint[] = [{ t: 1, lat: 0, lon: 0, kind: 'view', note: 'summit' }];
    const md = tripReportMarkdown(trip({ name: 'Hill repeats', weather: 'clear', feeling: 4, rpe: 8, waypoints: wps }), 'kmh');
    expect(md).toMatch(/^# Hill repeats/);
    expect(md).toContain('| Distance | 5.00 km |');
    expect(md).toContain('Weather | clear');
    expect(md).toContain('## Waypoints');
    expect(md).toContain('view — summit');
  });
  it('lifetime report totals and per-mode breakdown', () => {
    const trips = [summary('a', { mode: 'bike', distanceM: 20000 }), summary('b', { mode: 'run', distanceM: 5000 })];
    const md = lifetimeReportMarkdown(trips, 'kmh');
    expect(md).toContain('# Lifetime report');
    expect(md).toContain('| Trips | 2 |');
    expect(md).toContain('## By mode');
    expect(md).toMatch(/\*\*bike\*\*/);
  });
  it('period report filters by range', () => {
    const trips = [summary('in', { startedUtc: '2026-06-10T08:00:00' }), summary('out', { startedUtc: '2026-01-01T08:00:00' })];
    const from = new Date('2026-06-01').getTime();
    const to = new Date('2026-06-30').getTime();
    const md = periodReportMarkdown(trips, 'June', from, to, 'kmh');
    expect(md).toContain('| Trips | 1 |');
  });
});

describe('enjoyment', () => {
  const trips = [
    summary('1', { mode: 'run', feeling: 5, distanceM: 4000 }),
    summary('2', { mode: 'run', feeling: 4, distanceM: 4000 }),
    summary('3', { mode: 'bike', feeling: 2, distanceM: 30000 }),
  ];
  it('feeling by mode is sorted best-first', () => {
    const fm = feelingByMode(trips);
    expect(fm[0].key).toBe('run');
    expect(fm[0].avgFeeling).toBeGreaterThan(fm[1].avgFeeling);
  });
  it('feeling by distance band', () => {
    const fd = feelingByDistanceBand(trips);
    expect(fd.find((b) => b.key === '0–5 km')).toBeTruthy();
  });
  it('insights are generated with enough data, gated otherwise', () => {
    expect(enjoymentInsights(trips).join(' ')).toMatch(/run/);
    expect(enjoymentInsights([summary('x', { feeling: 5 })])[0]).toMatch(/Rate how/);
  });
});
