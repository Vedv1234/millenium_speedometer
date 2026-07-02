import Constants from 'expo-constants';
import { initializeApp, getApps, FirebaseApp } from 'firebase/app';

/**
 * Centralized Firebase bootstrap. Reads keys injected via app.config.ts `extra`.
 * If any key is missing the app runs in LOCAL-ONLY mode: no auth, no upload, no model
 * sync — the speedometer and on-device inference still work fully. This is what makes
 * "set up Firebase later and it just works" true: filling in .env flips this on with
 * zero code changes.
 */
export interface FirebaseConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket: string;
  messagingSenderId: string;
  appId: string;
}

const raw = (Constants.expoConfig?.extra as { firebase?: Partial<FirebaseConfig> })?.firebase ?? {};

export const firebaseConfig: FirebaseConfig = {
  apiKey: raw.apiKey ?? '',
  authDomain: raw.authDomain ?? '',
  projectId: raw.projectId ?? '',
  storageBucket: raw.storageBucket ?? '',
  messagingSenderId: raw.messagingSenderId ?? '',
  appId: raw.appId ?? '',
};

export const isFirebaseConfigured = Boolean(
  firebaseConfig.apiKey && firebaseConfig.projectId && firebaseConfig.appId
);

/**
 * Whether Cloud Storage is available. Storage requires the Blaze plan on new projects,
 * so it is opt-in: leave `storageBucket` blank to run Firestore-only (auth + trip backup
 * still work). Features that need Storage (raw training-data upload, model download)
 * no-op when this is false.
 */
export const isStorageConfigured = isFirebaseConfigured && Boolean(firebaseConfig.storageBucket);

let app: FirebaseApp | null = null;

export function getFirebaseApp(): FirebaseApp | null {
  if (!isFirebaseConfigured) return null;
  if (!app) {
    app = getApps().length ? getApps()[0] : initializeApp(firebaseConfig);
  }
  return app;
}
