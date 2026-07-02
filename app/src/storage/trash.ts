import AsyncStorage from '@react-native-async-storage/async-storage';
import { Trip } from '../types';
import { loadTrip, deleteTrip, saveTrip } from './trips';
import { TrashEntry, purgeExpired } from '../trash/model';

/**
 * Trash store backing soft-delete/restore (round 62). Holds full trips so they can be
 * fully recovered; auto-purged by the retention window.
 */
const KEY = 'trash:v1';

export async function listTrash(): Promise<TrashEntry[]> {
  const raw = await AsyncStorage.getItem(KEY);
  return raw ? (JSON.parse(raw) as TrashEntry[]) : [];
}

async function writeTrash(entries: TrashEntry[]): Promise<void> {
  await AsyncStorage.setItem(KEY, JSON.stringify(entries));
}

/** Move a trip to trash (removes it from the active index), keeping it recoverable. */
export async function softDeleteTrip(id: string, now = Date.now()): Promise<void> {
  const trip = await loadTrip(id);
  if (!trip) { await deleteTrip(id); return; }
  const entries = await listTrash();
  await writeTrash([...entries.filter((e) => e.trip.id !== id), { trip, deletedAt: now }]);
  await deleteTrip(id);
}

/** Restore a trip from trash back into the active index. */
export async function restoreFromTrash(id: string): Promise<Trip | null> {
  const entries = await listTrash();
  const entry = entries.find((e) => e.trip.id === id);
  if (!entry) return null;
  await saveTrip(entry.trip);
  await writeTrash(entries.filter((e) => e.trip.id !== id));
  return entry.trip;
}

/** Permanently remove one trashed trip. */
export async function purgeFromTrash(id: string): Promise<void> {
  const entries = await listTrash();
  await writeTrash(entries.filter((e) => e.trip.id !== id));
}

export async function emptyTrash(): Promise<void> {
  await AsyncStorage.removeItem(KEY);
}

/** Drop entries older than the retention window; returns how many remain. */
export async function autoPurgeTrash(retentionDays: number, now = Date.now()): Promise<number> {
  const entries = await listTrash();
  const kept = purgeExpired(entries, retentionDays, now);
  if (kept.length !== entries.length) await writeTrash(kept);
  return kept.length;
}
