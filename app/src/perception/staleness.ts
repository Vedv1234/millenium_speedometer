/**
 * Source freshness / staleness (round 87). Perception sources update at different rates and some
 * drop out (GPS in a tunnel, camera at night); a reading's trust should decay with age and be
 * dropped once stale. Pure + testable.
 */
import { SourceValue } from './types';

/** True once the reading is older than maxAgeMs. */
export function isStale<T>(v: SourceValue<T>, now: number, maxAgeMs: number): boolean {
  return now - v.t > maxAgeMs;
}

/**
 * Freshness weight in [0,1]: 1 when just-received, decaying linearly to 0 at maxAgeMs. Multiply a
 * source's confidence by this before fusing so old readings count less.
 */
export function freshnessWeight<T>(v: SourceValue<T>, now: number, maxAgeMs: number): number {
  if (maxAgeMs <= 0) return 1;
  const age = Math.max(0, now - v.t);
  return Math.max(0, 1 - age / maxAgeMs);
}

/** Effective confidence = confidence × freshness. */
export function effectiveConfidence<T>(v: SourceValue<T>, now: number, maxAgeMs: number): number {
  return Math.max(0, Math.min(1, v.confidence)) * freshnessWeight(v, now, maxAgeMs);
}
