/**
 * Unified driving-scene world state (round 87). A single store that every perception source writes
 * into (keyed by capability), with timestamps so consumers can ask for a fresh snapshot. This is
 * the one place that holds "what we currently believe about the world", decoupling producers (the
 * models) from consumers (risk fusion, HUD, logging). Pure + testable.
 */
import { Capability, SourceValue } from './types';
import { effectiveConfidence, isStale } from './staleness';

export interface SnapshotEntry<T = unknown> {
  value: T;
  confidence: number; // freshness-adjusted
  rawConfidence: number;
  ageMs: number;
  stale: boolean;
}

export class WorldState {
  private store = new Map<string, SourceValue<unknown>>();

  /** Record/replace the latest reading for a capability. */
  update<T>(capability: Capability | string, value: T, confidence: number, t: number): void {
    this.store.set(capability, { value, confidence, t });
  }

  get<T>(capability: Capability | string): SourceValue<T> | undefined {
    return this.store.get(capability) as SourceValue<T> | undefined;
  }

  /** Freshness-adjusted entry for a capability, or undefined if never set. */
  entry<T>(capability: Capability | string, now: number, maxAgeMs = 1500): SnapshotEntry<T> | undefined {
    const v = this.store.get(capability) as SourceValue<T> | undefined;
    if (!v) return undefined;
    return {
      value: v.value,
      confidence: effectiveConfidence(v, now, maxAgeMs),
      rawConfidence: v.confidence,
      ageMs: now - v.t,
      stale: isStale(v, now, maxAgeMs),
    };
  }

  /** Full snapshot of all capabilities with freshness flags. */
  snapshot(now: number, maxAgeMs = 1500): Record<string, SnapshotEntry> {
    const out: Record<string, SnapshotEntry> = {};
    for (const [cap] of this.store) {
      const e = this.entry(cap, now, maxAgeMs);
      if (e) out[cap] = e;
    }
    return out;
  }

  /** Drop entries older than maxAgeMs (housekeeping). */
  prune(now: number, maxAgeMs: number): void {
    for (const [cap, v] of this.store) if (isStale(v, now, maxAgeMs)) this.store.delete(cap);
  }

  reset(): void {
    this.store.clear();
  }
}
