import { Trip, TransportMode, RoutePoint } from '../types';

/**
 * Build a manual (e.g. treadmill / indoor) trip with no GPS track (feature 3). Pure +
 * testable. Synthesizes a two-point flat route so existing per-trip stats still work.
 */
export function buildManualTrip(distanceM: number, durationMs: number, mode: TransportMode, startMs = Date.now()): Trip {
  const avgSpeedMps = durationMs > 0 ? distanceM / (durationMs / 1000) : 0;
  // Minimal synthetic route: two coincident points so route-based code degrades gracefully.
  const route: RoutePoint[] = [
    { t: startMs, lat: 0, lon: 0, speedMps: avgSpeedMps, alt: null },
    { t: startMs + durationMs, lat: 0, lon: 0, speedMps: avgSpeedMps, alt: null },
  ];
  return {
    id: `manual_${startMs}`,
    startedUtc: new Date(startMs).toISOString(),
    endedUtc: new Date(startMs + durationMs).toISOString(),
    durationMs,
    distanceM,
    maxSpeedMps: avgSpeedMps,
    avgSpeedMps,
    elevationGainM: 0,
    mode,
    route,
    harshEvents: [],
    smoothnessScore: 100,
    tags: ['manual'],
  };
}
