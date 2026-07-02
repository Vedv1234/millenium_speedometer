import AsyncStorage from '@react-native-async-storage/async-storage';
import { Trip } from '../types';
import { selectTripsToPrune } from './retention';

/**
 * Local persistence for completed trips (feature 2). The index holds lightweight
 * summaries for the list; full trips (with route polyline) are stored per-id and loaded
 * on demand for the detail view.
 */
const INDEX_KEY = 'trips:index';

export interface TripSummary {
  id: string;
  startedUtc: string;
  durationMs: number;
  distanceM: number;
  maxSpeedMps: number;
  avgSpeedMps: number;
  elevationGainM: number;
  mode: Trip['mode'];
  smoothnessScore: number;
  name?: string;
  favorite?: boolean;
  tags?: string[];
  rating?: number;
  gearId?: string; // round 38
  rpe?: number; // round 38
  weather?: Trip['weather']; // round 39
  surface?: Trip['surface']; // round 39
  feeling?: number; // round 39
  // round 22: trip endpoints (for place / commute detection). Optional for back-compat.
  startLat?: number;
  startLon?: number;
  endLat?: number;
  endLon?: number;
  note?: string; // round 75: truncated note for journal preview / search
}

function toSummary(t: Trip): TripSummary {
  const { route, harshEvents, endedUtc, note, overspeedEvents, splits, ...rest } = t;
  const first = route[0];
  const last = route[route.length - 1];
  const coords = first && last
    ? { startLat: first.lat, startLon: first.lon, endLat: last.lat, endLon: last.lon }
    : {};
  // Keep a truncated note in the lightweight index for the journal/search.
  const notePreview = note && note.trim() ? { note: note.trim().slice(0, 200) } : {};
  return { ...rest, ...coords, ...notePreview };
}

export async function saveTrip(trip: Trip): Promise<void> {
  await AsyncStorage.setItem(`trip:${trip.id}`, JSON.stringify(trip));
  const index = await listTrips();
  await AsyncStorage.setItem(
    INDEX_KEY,
    JSON.stringify([toSummary(trip), ...index.filter((s) => s.id !== trip.id)])
  );
}

export async function listTrips(): Promise<TripSummary[]> {
  const raw = await AsyncStorage.getItem(INDEX_KEY);
  return raw ? (JSON.parse(raw) as TripSummary[]) : [];
}

export async function loadTrip(id: string): Promise<Trip | null> {
  const raw = await AsyncStorage.getItem(`trip:${id}`);
  return raw ? (JSON.parse(raw) as Trip) : null;
}

export async function deleteTrip(id: string): Promise<void> {
  await AsyncStorage.removeItem(`trip:${id}`);
  const index = await listTrips();
  await AsyncStorage.setItem(INDEX_KEY, JSON.stringify(index.filter((s) => s.id !== id)));
}

/** Lifetime odometer across all saved trips. */
export async function totalDistanceM(): Promise<number> {
  const index = await listTrips();
  return index.reduce((sum, t) => sum + t.distanceM, 0);
}

/**
 * Enforce the retention policy (round-9 settings): prune trips older than maxAgeDays and/or beyond
 * maxCount (favourites kept). Returns how many were deleted. Safe to call on launch; a no-op when
 * both limits are 0.
 */
export async function enforceTripRetention(maxAgeDays: number, maxCount: number, now = Date.now()): Promise<number> {
  if (maxAgeDays <= 0 && maxCount <= 0) return 0;
  const index = await listTrips();
  const ids = selectTripsToPrune(index, maxAgeDays, maxCount, now);
  for (const id of ids) await deleteTrip(id);
  return ids.length;
}

/** Patch user-editable metadata (name/note/favorite) on a trip (feature 1). */
export async function updateTripMeta(
  id: string,
  patch: Partial<Pick<Trip, 'name' | 'note' | 'favorite' | 'tags' | 'photoUri' | 'rating' | 'gearId' | 'rpe' | 'weather' | 'surface' | 'feeling'>>
): Promise<void> {
  const trip = await loadTrip(id);
  if (!trip) return;
  await saveTrip({ ...trip, ...patch }); // saveTrip rewrites the summary index too
}

/**
 * Apply the same metadata patch to many trips at once (round 56). `tagToAdd` appends a
 * tag to each trip's existing list rather than overwriting. Rewrites the index once.
 */
export async function bulkUpdateTrips(
  ids: string[],
  patch: Partial<Pick<Trip, 'mode' | 'favorite'>>,
  tagToAdd?: string
): Promise<void> {
  const idSet = new Set(ids);
  for (const id of ids) {
    const trip = await loadTrip(id);
    if (!trip) continue;
    const tags = tagToAdd && tagToAdd.trim() && !(trip.tags ?? []).includes(tagToAdd.trim())
      ? [...(trip.tags ?? []), tagToAdd.trim()]
      : trip.tags;
    await AsyncStorage.setItem(`trip:${id}`, JSON.stringify({ ...trip, ...patch, tags }));
  }
  // Rewrite the index in one pass.
  const index = await listTrips();
  const next = index.map((s) =>
    idSet.has(s.id)
      ? { ...s, ...patch, tags: tagToAdd && tagToAdd.trim() && !(s.tags ?? []).includes(tagToAdd.trim()) ? [...(s.tags ?? []), tagToAdd.trim()] : s.tags }
      : s
  );
  await AsyncStorage.setItem(INDEX_KEY, JSON.stringify(next));
}

/** Delete every trip and the index (feature 16). */
export async function clearAllTrips(): Promise<void> {
  const index = await listTrips();
  await Promise.all(index.map((s) => AsyncStorage.removeItem(`trip:${s.id}`)));
  await AsyncStorage.removeItem(INDEX_KEY);
}
