import type { TripSummary } from '../storage/trips';

/**
 * Session-RPE training load (features 5–7). Pure + testable.
 * Foster's session-RPE = RPE (1–10) × duration in minutes — a simple, sensor-free load.
 */
export function sessionRpeLoad(rpe: number, durationMs: number): number {
  if (!rpe || rpe <= 0) return 0;
  return Math.round(rpe * (durationMs / 60000));
}

/** Total session-RPE load over the last 7 days. */
export function weeklyRpeLoad(trips: TripSummary[], now = Date.now()): number {
  const cut = now - 7 * 86400000;
  let load = 0;
  for (const t of trips) {
    const ts = new Date(t.startedUtc).getTime();
    if (isNaN(ts) || ts < cut) continue;
    load += sessionRpeLoad(t.rpe ?? 0, t.durationMs);
  }
  return load;
}

/** Average RPE across trips that have one logged (0 if none). */
export function averageRpe(trips: TripSummary[]): number {
  const rated = trips.filter((t) => (t.rpe ?? 0) > 0);
  if (rated.length === 0) return 0;
  return +(rated.reduce((s, t) => s + (t.rpe as number), 0) / rated.length).toFixed(1);
}
