import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * Pending cloud-upload retry queue (integration round). Auto-sync used to fire-and-forget: a
 * failed trip upload (offline, auth hiccup, rules) was silently lost, so the user believed their
 * trip synced when it didn't. Now failures are queued by trip id and retried on the next launch /
 * manual "Retry sync". Firebase-free (the uploader is injected) so the queue logic is unit-testable.
 */
const KEY = 'pendingUploads:v1';

// ---- pure queue model ----
export function addPendingId(ids: string[], id: string, max = 200): string[] {
  const next = ids.filter((x) => x !== id);
  next.push(id);
  return next.length > max ? next.slice(next.length - max) : next;
}

export function removePendingId(ids: string[], id: string): string[] {
  return ids.filter((x) => x !== id);
}

// ---- persistence ----
export async function loadPendingIds(): Promise<string[]> {
  const raw = await AsyncStorage.getItem(KEY);
  return raw ? (JSON.parse(raw) as string[]) : [];
}

async function savePendingIds(ids: string[]): Promise<void> {
  await AsyncStorage.setItem(KEY, JSON.stringify(ids));
}

export async function markTripPending(id: string): Promise<void> {
  await savePendingIds(addPendingId(await loadPendingIds(), id));
}

export async function pendingUploadCount(): Promise<number> {
  return (await loadPendingIds()).length;
}

export interface FlushResult {
  uploaded: number;
  remaining: number;
}

/**
 * Retry every queued upload. `upload(id)` returns true on success (the id is then dropped) or a
 * trip that no longer exists should also resolve true so it's not retried forever. Best-effort:
 * a thrown/false result keeps the id queued for next time.
 */
export async function flushPendingUploads(upload: (id: string) => Promise<boolean>): Promise<FlushResult> {
  let ids = await loadPendingIds();
  if (ids.length === 0) return { uploaded: 0, remaining: 0 };
  let uploaded = 0;
  for (const id of [...ids]) {
    try {
      if (await upload(id)) {
        ids = removePendingId(ids, id);
        uploaded++;
      }
    } catch {
      // keep it queued
    }
  }
  await savePendingIds(ids);
  return { uploaded, remaining: ids.length };
}
