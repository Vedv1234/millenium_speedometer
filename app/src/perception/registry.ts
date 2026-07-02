/**
 * Model registry (round 87). One catalogue of every on-device model — its capability, version,
 * enabled flag, load state, and last run — loaded from the shared perception_meta.json. The
 * scheduler/degradation layers query it; it gives a single health summary. Pure + testable.
 */
import meta from '../../assets/models/perception_meta.json';
import { ModelSpec } from './types';

export interface ModelEntry extends ModelSpec {
  version: string;
  enabled: boolean;
  loaded: boolean;
  lastRun: number | null;
}

export const FRAME_BUDGET_MS = meta.frame_budget_ms as number;

export class ModelRegistry {
  private models = new Map<string, ModelEntry>();

  constructor(specs: ModelSpec[] = meta.models as ModelSpec[]) {
    for (const s of specs) this.models.set(s.name, { ...s, version: 'bootstrap', enabled: true, loaded: false, lastRun: null });
  }

  setLoaded(name: string, loaded: boolean, version?: string): void {
    const m = this.models.get(name);
    if (m) {
      m.loaded = loaded;
      if (version) m.version = version;
    }
  }

  setEnabled(name: string, enabled: boolean): void {
    const m = this.models.get(name);
    if (m) m.enabled = enabled;
  }

  markRun(name: string, t: number): void {
    const m = this.models.get(name);
    if (m) m.lastRun = t;
  }

  /** Active = enabled (models can run with a heuristic fallback even when not loaded). */
  active(): ModelEntry[] {
    return [...this.models.values()].filter((m) => m.enabled);
  }

  byCapability(capability: string): ModelEntry[] {
    return [...this.models.values()].filter((m) => m.capability === capability);
  }

  get(name: string): ModelEntry | undefined {
    return this.models.get(name);
  }

  health(): { total: number; enabled: number; loaded: number } {
    const all = [...this.models.values()];
    return { total: all.length, enabled: all.filter((m) => m.enabled).length, loaded: all.filter((m) => m.loaded).length };
  }

  specs(): ModelSpec[] {
    return this.active().map(({ name, capability, priority, typicalCostMs, intervalMs }) => ({ name, capability, priority, typicalCostMs, intervalMs }));
  }
}
