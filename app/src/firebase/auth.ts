import { getAuth, signInAnonymously, onAuthStateChanged, User } from 'firebase/auth';
import { getFirebaseApp, isFirebaseConfigured } from './config';

/**
 * Anonymous auth (Spark-plan friendly). Returns the uid, or null in local-only mode.
 * Anonymous auth must be enabled in the Firebase console for this to succeed.
 */
export async function ensureSignedIn(): Promise<string | null> {
  const app = getFirebaseApp();
  if (!app || !isFirebaseConfigured) return null;
  const auth = getAuth(app);
  if (auth.currentUser) return auth.currentUser.uid;
  const cred = await signInAnonymously(auth);
  return cred.user.uid;
}

export function watchAuth(cb: (user: User | null) => void): () => void {
  const app = getFirebaseApp();
  if (!app) {
    cb(null);
    return () => {};
  }
  return onAuthStateChanged(getAuth(app), cb);
}
