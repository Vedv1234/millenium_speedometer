import { Trip } from '../types';

/**
 * Lap analytics from manual lap markers (features 5–8). Pure + testable.
 * trip.splits hold cumulative distance/elapsed at each lap press; we difference them
 * (plus the final segment to trip end) into per-lap stats.
 */
export interface Lap {
  index: number;
  distanceM: number;
  durationMs: number;
  avgSpeedMps: number;
}

export function lapsFromSplits(trip: Trip): Lap[] {
  const marks = trip.splits ?? [];
  if (marks.length === 0) return [];
  const laps: Lap[] = [];
  let prevD = 0, prevT = 0;
  const points = [...marks.map((m) => ({ distanceM: m.distanceM, elapsedMs: m.elapsedMs })), { distanceM: trip.distanceM, elapsedMs: trip.durationMs }];
  for (let i = 0; i < points.length; i++) {
    const dM = points[i].distanceM - prevD;
    const dT = points[i].elapsedMs - prevT;
    if (dT > 0 && dM >= 0) {
      laps.push({ index: i + 1, distanceM: Math.round(dM), durationMs: dT, avgSpeedMps: +(dM / (dT / 1000)).toFixed(2) });
    }
    prevD = points[i].distanceM;
    prevT = points[i].elapsedMs;
  }
  return laps;
}

export interface LapStats {
  fastestIndex: number | null; // by avg speed
  slowestIndex: number | null;
  avgLapMs: number;
}

export function lapStats(laps: Lap[]): LapStats {
  if (laps.length === 0) return { fastestIndex: null, slowestIndex: null, avgLapMs: 0 };
  let fast = laps[0], slow = laps[0];
  for (const l of laps) {
    if (l.avgSpeedMps > fast.avgSpeedMps) fast = l;
    if (l.avgSpeedMps < slow.avgSpeedMps) slow = l;
  }
  const avgLapMs = Math.round(laps.reduce((s, l) => s + l.durationMs, 0) / laps.length);
  return { fastestIndex: fast.index, slowestIndex: slow.index, avgLapMs };
}

/** Lap-time consistency 0–100 (higher = more even laps). */
export function lapConsistency(laps: Lap[]): number {
  if (laps.length < 2) return 100;
  const times = laps.map((l) => l.durationMs);
  const mean = times.reduce((a, b) => a + b, 0) / times.length;
  if (mean <= 0) return 100;
  const sd = Math.sqrt(times.reduce((a, b) => a + (b - mean) ** 2, 0) / times.length);
  return Math.round(Math.max(0, Math.min(100, (1 - sd / mean) * 100)));
}

/** True if laps trend faster over the session (negative split). */
export function negativeSplitLaps(laps: Lap[]): boolean {
  if (laps.length < 2) return false;
  const mid = Math.floor(laps.length / 2);
  const firstAvg = laps.slice(0, mid).reduce((s, l) => s + l.avgSpeedMps, 0) / mid;
  const secondAvg = laps.slice(mid).reduce((s, l) => s + l.avgSpeedMps, 0) / (laps.length - mid);
  return secondAvg > firstAvg;
}
