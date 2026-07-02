import type { TripSummary } from '../storage/trips';

/**
 * Trip data-quality / anomaly detection (features 1–8). Pure + testable.
 * Uses only summary fields, so it runs over the whole index cheaply.
 */
export type QualityFlag = 'no-duration' | 'zero-distance' | 'max-below-avg' | 'implausible-max' | 'implausible-avg';

const FLAG_LABELS: Record<QualityFlag, string> = {
  'no-duration': 'no duration',
  'zero-distance': 'no distance',
  'max-below-avg': 'max < average (impossible)',
  'implausible-max': 'implausible top speed',
  'implausible-avg': 'implausible average speed',
};

export function flagLabel(f: QualityFlag): string {
  return FLAG_LABELS[f];
}

/** Generous per-mode ceiling for top speed (m/s) before it's likely a GPS spike. */
export function modePlausibleMaxMps(mode: string): number {
  switch (mode) {
    case 'still': return 2;
    case 'walk': return 4;
    case 'run': return 8;
    case 'bike': return 25;
    case 'vehicle': return 80;
    default: return 80;
  }
}

function modeAvgCeilingMps(mode: string): number {
  switch (mode) {
    case 'walk': return 3.5;
    case 'run': return 7;
    case 'bike': return 18;
    case 'vehicle': return 55;
    default: return 60;
  }
}

export function tripQualityFlags(t: TripSummary): QualityFlag[] {
  const flags: QualityFlag[] = [];
  if (t.durationMs <= 0) flags.push('no-duration');
  if (t.distanceM < 5 && t.durationMs > 60000) flags.push('zero-distance');
  if (t.avgSpeedMps > 0.5 && t.maxSpeedMps + 0.1 < t.avgSpeedMps) flags.push('max-below-avg');
  if (t.maxSpeedMps > modePlausibleMaxMps(t.mode)) flags.push('implausible-max');
  if (t.avgSpeedMps > modeAvgCeilingMps(t.mode)) flags.push('implausible-avg');
  return flags;
}

export function isAnomalous(t: TripSummary): boolean {
  return tripQualityFlags(t).length > 0;
}

export interface AnomalousTrip {
  trip: TripSummary;
  flags: QualityFlag[];
}

export function anomalousTrips(trips: TripSummary[]): AnomalousTrip[] {
  return trips
    .map((trip) => ({ trip, flags: tripQualityFlags(trip) }))
    .filter((x) => x.flags.length > 0);
}

/** Data-health score 0–100 = % of trips with no quality flags. */
export function dataHealthScore(trips: TripSummary[]): number {
  if (trips.length === 0) return 100;
  const clean = trips.filter((t) => tripQualityFlags(t).length === 0).length;
  return Math.round((clean / trips.length) * 100);
}

/** Count of trips affected by each flag type, most common first. */
export function qualityBreakdown(trips: TripSummary[]): { flag: QualityFlag; count: number }[] {
  const map = new Map<QualityFlag, number>();
  for (const t of trips) for (const f of tripQualityFlags(t)) map.set(f, (map.get(f) ?? 0) + 1);
  return [...map.entries()].map(([flag, count]) => ({ flag, count })).sort((a, b) => b.count - a.count);
}
