import type { TripSummary } from '../storage/trips';
import type { SavedPlace } from '../storage/places';
import { tripEndpoints } from '../stats/placeStats';

/**
 * Commute time prediction over saved-place corridors (features 1–8). Pure + testable.
 * Builds on round-22 endpoint detection to learn typical travel times between places.
 */
export function corridorKey(a: string, b: string): string {
  return [a, b].sort().join(' ↔ ');
}

function median(xs: number[]): number {
  if (xs.length === 0) return 0;
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : Math.round((s[m - 1] + s[m]) / 2);
}

export function medianDurationMs(trips: TripSummary[]): number {
  return median(trips.map((t) => t.durationMs));
}

export function medianDistanceM(trips: TripSummary[]): number {
  return median(trips.map((t) => t.distanceM));
}

/** Trips whose endpoints connect two named places (either direction). */
export function tripsOnCorridor(trips: TripSummary[], places: SavedPlace[], aName: string, bName: string, radiusM: number): TripSummary[] {
  return trips.filter((t) => {
    const ep = tripEndpoints(t, places, radiusM);
    if (!ep.from || !ep.to) return false;
    return corridorKey(ep.from, ep.to) === corridorKey(aName, bName);
  });
}

export function predictArrivalMs(departMs: number, durationMs: number): number {
  return departMs + durationMs;
}

/** When to leave to arrive by a target time. */
export function leaveByMs(arriveByMs: number, durationMs: number): number {
  return arriveByMs - durationMs;
}

export interface Corridor {
  key: string;
  count: number;
  medianDurationMs: number;
  medianDistanceM: number;
  typicalSpeedMps: number;
}

/** Aggregate every place-to-place corridor with at least `minTrips` trips. */
export function commuteCorridors(trips: TripSummary[], places: SavedPlace[], radiusM: number, minTrips = 2): Corridor[] {
  const groups = new Map<string, TripSummary[]>();
  for (const t of trips) {
    const ep = tripEndpoints(t, places, radiusM);
    if (!ep.from || !ep.to || ep.from === ep.to) continue;
    const key = corridorKey(ep.from, ep.to);
    const arr = groups.get(key) ?? [];
    arr.push(t);
    groups.set(key, arr);
  }
  const out: Corridor[] = [];
  for (const [key, arr] of groups) {
    if (arr.length < minTrips) continue;
    const dur = medianDurationMs(arr);
    const dist = medianDistanceM(arr);
    out.push({ key, count: arr.length, medianDurationMs: dur, medianDistanceM: dist, typicalSpeedMps: dur > 0 ? +(dist / (dur / 1000)).toFixed(2) : 0 });
  }
  return out.sort((a, b) => b.count - a.count);
}

/** Next occurrence (ms) of a daily local hour:minute, today if still ahead else tomorrow. */
export function nextDailyArrival(hour: number, minute: number, now = Date.now()): number {
  const d = new Date(now);
  const t = new Date(d.getFullYear(), d.getMonth(), d.getDate(), hour, minute, 0, 0);
  if (t.getTime() <= now) t.setDate(t.getDate() + 1);
  return t.getTime();
}
