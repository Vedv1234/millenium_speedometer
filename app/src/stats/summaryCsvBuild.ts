import type { TripSummary } from '../storage/trips';

/**
 * Build a CSV of all trip summaries (feature 13). Pure (no native deps) so it's
 * unit-testable; the share wrapper lives in summaryCsv.ts.
 */
const HEADERS = ['id', 'startedUtc', 'mode', 'distance_m', 'duration_ms', 'max_speed_mps', 'avg_speed_mps', 'elevation_gain_m', 'smoothness', 'name'];

function esc(v: string): string {
  return /[",\n]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v;
}

export function summariesToCsv(trips: TripSummary[]): string {
  const rows = trips.map((t) =>
    [
      t.id,
      t.startedUtc,
      t.mode,
      Math.round(t.distanceM),
      t.durationMs,
      t.maxSpeedMps.toFixed(2),
      t.avgSpeedMps.toFixed(2),
      Math.round(t.elevationGainM),
      t.smoothnessScore,
      esc(t.name ?? ''),
    ].join(',')
  );
  return [HEADERS.join(','), ...rows].join('\n');
}
