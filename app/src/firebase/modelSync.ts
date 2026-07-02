import { getStorage, ref, getDownloadURL, getMetadata } from 'firebase/storage';
import * as FileSystem from 'expo-file-system';
import { getFirebaseApp, isStorageConfigured } from './config';
import meta from '../../assets/models/model_meta.json';
import { setModelUri } from '../vision/modelUris';

/**
 * Downloads the latest retrained models from Cloud Storage (models/latest/*) and
 * caches them on device. Returns local URIs to hand to Models.load(), or null to
 * indicate "use the bundled fallback models". This closes the learning loop:
 * train offline -> upload_model.py pushes here -> app picks up the new version.
 *
 * We compare the remote model_meta version against the bundled one and only swap if
 * the remote is newer, so a missing/empty bucket safely falls back.
 */
const REMOTE = {
  meta: 'models/latest/model_meta.json',
  har: 'models/latest/har.tflite',
  speed: 'models/latest/speed.tflite',
};

const dir = `${FileSystem.cacheDirectory}models/`;

export interface SyncedModels {
  harUri: string;
  speedUri: string;
  version: string;
}

export async function syncModels(): Promise<SyncedModels | null> {
  const app = getFirebaseApp();
  if (!app || !isStorageConfigured) return null; // needs Cloud Storage → use bundled models
  const storage = getStorage(app);

  try {
    // Read remote version cheaply via custom metadata or the meta file's name.
    const metaRef = ref(storage, REMOTE.meta);
    await getMetadata(metaRef); // throws if not present -> fallback
    const metaUrl = await getDownloadURL(metaRef);
    const remoteMeta = await (await fetch(metaUrl)).json();
    if (!isNewer(remoteMeta.version, meta.version)) return null;

    await FileSystem.makeDirectoryAsync(dir, { intermediates: true }).catch(() => {});
    const harUri = await download(storage, REMOTE.har, `${dir}har.tflite`);
    const speedUri = await download(storage, REMOTE.speed, `${dir}speed.tflite`);
    await FileSystem.writeAsStringAsync(`${dir}model_meta.json`, JSON.stringify(remoteMeta));
    // Register in the shared model-URI registry so the "On-device models" panel reports versions.
    setModelUri('har', harUri, remoteMeta.version);
    setModelUri('speed', speedUri, remoteMeta.version);

    return { harUri, speedUri, version: remoteMeta.version };
  } catch (e) {
    console.warn('[modelSync] using bundled models:', e);
    return null;
  }
}

async function download(storage: ReturnType<typeof getStorage>, remotePath: string, dest: string) {
  const url = await getDownloadURL(ref(storage, remotePath));
  const res = await FileSystem.downloadAsync(url, dest);
  return res.uri;
}

/**
 * Vision models retrained offline and pushed to models/latest/<name>.tflite. Each is optional and
 * fetched independently; a missing file is skipped (the wrapper keeps its bundled placeholder).
 * Registers every downloaded file in the modelUris registry so the round 79–86 wrappers pick it up.
 */
const VISION_MODELS = ['signs', 'signs_det', 'lanes_seg', 'depth', 'flow', 'face_landmarks', 'scene', 'traffic_light'];

export async function syncVisionModels(): Promise<string[]> {
  const app = getFirebaseApp();
  if (!app || !isStorageConfigured) return []; // needs Cloud Storage → keep bundled models
  const storage = getStorage(app);
  await FileSystem.makeDirectoryAsync(dir, { intermediates: true }).catch(() => {});
  const delivered: string[] = [];
  for (const name of VISION_MODELS) {
    try {
      const uri = await download(storage, `models/latest/${name}.tflite`, `${dir}${name}.tflite`);
      setModelUri(name, uri);
      delivered.push(name);
    } catch {
      // model not published yet → keep the bundled placeholder
    }
  }
  return delivered;
}

/** Compare semantic-ish version strings; bootstrap < any dated/numbered release. */
function isNewer(remote: string, local: string): boolean {
  if (!remote) return false;
  if (local.includes('bootstrap')) return !remote.includes('bootstrap');
  return remote > local;
}
