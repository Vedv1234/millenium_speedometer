/**
 * App-data backup bundle (features 1–6). Pure + testable serialization/validation.
 * Covers settings and the auxiliary stores (places, gear, goals, plans, routes,
 * profiles, body log, collections, templates) — trips have their own backup.
 */
export const BACKUP_FORMAT = 'millenium-speedometer/appdata';
export const BACKUP_VERSION = 1;

export interface BackupBundle {
  format: string;
  version: number;
  exportedAt: string;
  data: Record<string, string>; // raw AsyncStorage key → JSON string value
}

/** Assemble a bundle from raw [key, value] entries (skips null values). */
export function buildBundle(entries: [string, string | null][], now = Date.now()): BackupBundle {
  const data: Record<string, string> = {};
  for (const [k, v] of entries) if (v != null) data[k] = v;
  return { format: BACKUP_FORMAT, version: BACKUP_VERSION, exportedAt: new Date(now).toISOString(), data };
}

export function isValidBundle(obj: unknown): obj is BackupBundle {
  if (!obj || typeof obj !== 'object') return false;
  const b = obj as Partial<BackupBundle>;
  return b.format === BACKUP_FORMAT && typeof b.version === 'number' && !!b.data && typeof b.data === 'object';
}

/** Parse + validate a backup JSON string; throws on malformed/foreign data. */
export function parseBundle(json: string): BackupBundle {
  let obj: unknown;
  try { obj = JSON.parse(json); } catch { throw new Error('Not valid JSON.'); }
  if (!isValidBundle(obj)) throw new Error('Not a Millenium Speedometer backup.');
  if (obj.version > BACKUP_VERSION) throw new Error('Backup is from a newer app version.');
  return obj;
}

export function bundleEntryCount(bundle: BackupBundle): number {
  return Object.keys(bundle.data).length;
}

export function bundleHasKey(bundle: BackupBundle, key: string): boolean {
  return Object.prototype.hasOwnProperty.call(bundle.data, key);
}

/** Entries ready to write back via AsyncStorage.multiSet. */
export function bundleToEntries(bundle: BackupBundle): [string, string][] {
  return Object.entries(bundle.data);
}
