/**
 * On-device model catalogue (integration round). One list of every shipped model — for the
 * Settings "On-device models" panel that surfaces each model's delivery state (bundled placeholder
 * vs a synced retrained version) and what happens when it's absent (a heuristic/classical fallback
 * keeps the feature working, or the feature is off). Pure + testable.
 */
export interface ModelCatalogEntry {
  name: string; // matches the modelUris registry key + models/latest/<name>.tflite
  label: string;
  kind: 'imu' | 'vision';
  /** What runs when no trained model is present. */
  fallback: 'bundled' | 'heuristic' | 'classical' | 'none';
}

export const MODEL_CATALOG: ModelCatalogEntry[] = [
  { name: 'har', label: 'Transport-mode (HAR)', kind: 'imu', fallback: 'heuristic' },
  { name: 'speed', label: 'Sensor-fusion speed', kind: 'imu', fallback: 'classical' },
  { name: 'signs', label: 'Speed-limit signs', kind: 'vision', fallback: 'none' },
  { name: 'signs_det', label: 'Sign detector', kind: 'vision', fallback: 'none' },
  { name: 'lanes_seg', label: 'Lane / road segmentation', kind: 'vision', fallback: 'none' },
  { name: 'depth', label: 'Monocular depth', kind: 'vision', fallback: 'none' },
  { name: 'flow', label: 'Optical-flow odometry', kind: 'vision', fallback: 'classical' },
  { name: 'face_landmarks', label: 'Driver monitoring', kind: 'vision', fallback: 'none' },
  { name: 'scene', label: 'Road-condition scene', kind: 'vision', fallback: 'heuristic' },
  { name: 'traffic_light', label: 'Traffic-light state', kind: 'vision', fallback: 'heuristic' },
];

export interface ModelStatusRow extends ModelCatalogEntry {
  version: string;
  synced: boolean;
}

/** Build display rows from the live registry functions (modelVersion / hasSyncedModel). */
export function modelStatusRows(versionFn: (name: string) => string, syncedFn: (name: string) => boolean): ModelStatusRow[] {
  return MODEL_CATALOG.map((e) => ({ ...e, version: versionFn(e.name), synced: syncedFn(e.name) }));
}

/** Short human status: "synced v2024…" or "bundled (heuristic fallback)". */
export function statusLabel(row: ModelStatusRow): string {
  if (row.synced) return `synced · ${row.version}`;
  const fb = row.fallback === 'none' ? 'needs training' : `${row.fallback} fallback`;
  return `bundled · ${fb}`;
}
