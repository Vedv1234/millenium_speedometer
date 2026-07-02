import { Trip } from '../types';

/**
 * Data-quality metrics (features 4, 5, 6). Pure + testable.
 */

/** Standard deviation of moving speeds (m/s). */
export function speedStdDevMps(trip: Trip): number {
  const speeds = trip.route.map((p) => p.speedMps).filter((s) => s > 0.5);
  if (speeds.length < 2) return 0;
  const mean = speeds.reduce((a, b) => a + b, 0) / speeds.length;
  const variance = speeds.reduce((a, b) => a + (b - mean) ** 2, 0) / speeds.length;
  return +Math.sqrt(variance).toFixed(2);
}

export interface RecordingGaps {
  count: number;
  longestMs: number;
  totalMs: number;
}

/** Detect gaps in the recording where consecutive fixes are > thresholdMs apart. */
export function recordingGaps(trip: Trip, thresholdMs = 5000): RecordingGaps {
  let count = 0;
  let longestMs = 0;
  let totalMs = 0;
  for (let i = 1; i < trip.route.length; i++) {
    const dt = trip.route[i].t - trip.route[i - 1].t;
    if (dt > thresholdMs) {
      count++;
      totalMs += dt;
      longestMs = Math.max(longestMs, dt);
    }
  }
  return { count, longestMs, totalMs };
}

/** 0..100 completeness: rewards having speed, altitude, and no large recording gaps. */
export function dataCompletenessScore(trip: Trip): number {
  if (trip.route.length < 2) return 0;
  const withSpeed = trip.route.filter((p) => p.speedMps > 0).length / trip.route.length;
  const withAlt = trip.route.filter((p) => p.alt != null).length / trip.route.length;
  const gaps = recordingGaps(trip);
  const gapPenalty = Math.min(1, gaps.totalMs / Math.max(1, trip.durationMs));
  const score = 100 * (0.4 * withSpeed + 0.4 * withAlt + 0.2 * (1 - gapPenalty));
  return Math.round(score);
}
