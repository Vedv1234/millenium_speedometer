import { getFirestore, doc, setDoc, collection, getDocs, serverTimestamp } from 'firebase/firestore';
import { getFirebaseApp } from './config';
import { ensureSignedIn } from './auth';
import { Trip } from '../types';
import { saveTrip, listTrips, loadTrip } from '../storage/trips';
import { fitRouteForFirestore } from '../trip/cloudFit';

/**
 * Cloud trip backup/restore (feature 1, round 3) — Firestore-only, no Cloud Storage
 * (so it works on the free Spark plan). The entire trip, including its route polyline,
 * is stored in a single Firestore document under users/{uid}/trips/{id}. Firestore caps
 * a document at 1 MB, so the route is progressively simplified (Douglas–Peucker) until
 * the payload fits — long drives lose a few redundant points but keep their shape.
 * All paths are scoped to the signed-in uid so the security rules isolate users.
 * No-ops gracefully in local-only mode.
 */

/** Re-upload a trip by id (for the pending-upload retry queue). Missing trip → true (drop it). */
export async function reuploadTripById(id: string): Promise<boolean> {
  const trip = await loadTrip(id);
  if (!trip) return true;
  return uploadTripToCloud(trip);
}

export async function uploadTripToCloud(trip: Trip): Promise<boolean> {
  const app = getFirebaseApp();
  if (!app) return false;
  const uid = await ensureSignedIn();
  if (!uid) return false;

  const db = getFirestore(app);
  // Store the full trip (route trimmed to fit the 1 MB doc limit) plus flat summary
  // fields that stay cheap to list/query without reading the whole route back.
  const stored: Trip = { ...trip, route: fitRouteForFirestore(trip.route) };
  await setDoc(doc(db, 'users', uid, 'trips', trip.id), {
    startedUtc: trip.startedUtc,
    distanceM: trip.distanceM,
    durationMs: trip.durationMs,
    maxSpeedMps: trip.maxSpeedMps,
    avgSpeedMps: trip.avgSpeedMps,
    mode: trip.mode,
    smoothnessScore: trip.smoothnessScore,
    trip: stored,
    syncedAt: serverTimestamp(),
  });
  return true;
}

/**
 * Pull any cloud trips not present locally and merge them into local storage.
 * Returns the number of trips restored.
 */
export async function restoreCloudTrips(): Promise<number> {
  const app = getFirebaseApp();
  if (!app) return 0;
  const uid = await ensureSignedIn();
  if (!uid) return 0;

  const db = getFirestore(app);
  const localIds = new Set((await listTrips()).map((t) => t.id));

  const snap = await getDocs(collection(db, 'users', uid, 'trips'));
  let restored = 0;
  for (const d of snap.docs) {
    if (localIds.has(d.id)) continue;
    const trip = d.data().trip as Trip | undefined;
    if (!trip) continue; // legacy/summary-only doc with no embedded trip → skip
    try {
      await saveTrip(trip);
      restored++;
    } catch {
      // skip malformed trips
    }
  }
  return restored;
}
