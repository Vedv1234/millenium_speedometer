/**
 * Synced-model URI registry (integration round). The native model wrappers (signs, depth, lanes,
 * flow, face, scene, traffic_light, …) `require()` a bundled placeholder by default; once the
 * learning loop downloads a retrained model (firebase/modelSync), it registers the on-device file
 * URI here and every wrapper's `load()` prefers it. This is the device side of model delivery —
 * pure, testable, and a no-op until a synced model exists ("configure later, it just works").
 */
const synced = new Map<string, { uri: string; version: string }>();

/** Record a freshly-downloaded model file for a model name (e.g. 'depth', 'signs'). */
export function setModelUri(name: string, uri: string, version = 'synced'): void {
  synced.set(name, { uri, version });
}

/** The synced file URI to load for a model, or undefined to fall back to the bundled asset. */
export function resolvedModelUri(name: string): string | undefined {
  return synced.get(name)?.uri;
}

/** The version of the synced model, or 'bundled' if none. */
export function modelVersion(name: string): string {
  return synced.get(name)?.version ?? 'bundled';
}

export function hasSyncedModel(name: string): boolean {
  return synced.has(name);
}

export function clearModelUris(): void {
  synced.clear();
}
