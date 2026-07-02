import { getFirestore, doc, setDoc, serverTimestamp } from 'firebase/firestore';
import { getStorage, ref, uploadString } from 'firebase/storage';
import { getFirebaseApp, isStorageConfigured } from './config';
import { ensureSignedIn } from './auth';
import { SessionRecord } from '../types';

/**
 * Uploads a recorded session for offline retraining.
 *  - Firestore: lightweight session metadata under users/{uid}/sessions/{sessionId}.
 *  - Storage: the raw windowed IMU + GPS labels as JSON at
 *      recordings/{uid}/{sessionId}.json
 *
 * The raw windows are large, so this path requires Cloud Storage. Without Storage
 * (free Spark plan) it no-ops and returns false — training-data collection stays local.
 * Also no-ops in local-only mode. All paths are scoped to the authenticated uid so the
 * provided security rules can lock data per-user.
 */
export async function uploadSession(session: SessionRecord): Promise<boolean> {
  const app = getFirebaseApp();
  if (!app || !isStorageConfigured) return false;
  const uid = await ensureSignedIn();
  if (!uid) return false;

  const db = getFirestore(app);
  const storage = getStorage(app);

  const goodWindows = session.windows.filter((w) => w.gpsIsGood).length;

  await setDoc(doc(db, 'users', uid, 'sessions', session.sessionId), {
    startedUtc: session.startedUtc,
    modeLabel: session.modeLabel,
    windowCount: session.windows.length,
    labeledSpeedWindows: goodWindows,
    uploadedAt: serverTimestamp(),
    storagePath: `recordings/${uid}/${session.sessionId}.json`,
  });

  const payload = JSON.stringify(session);
  await uploadString(
    ref(storage, `recordings/${uid}/${session.sessionId}.json`),
    payload,
    'raw',
    { contentType: 'application/json' }
  );

  return true;
}
