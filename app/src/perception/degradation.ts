/**
 * Graceful-degradation resolver (round 87). Given which models are healthy (enabled + loaded or
 * heuristic-capable) and which are stale, decide which high-level capabilities are currently
 * available and which fall back. E.g. lose `depth` → forward-collision degrades to visual-odometry
 * closing-rate; lose the camera entirely → speed still works from GPS/IMU. Pure + testable.
 */
import { ModelEntry } from './registry';

export interface CapabilityStatus {
  capability: string;
  available: boolean;
  degraded: boolean; // available only via a fallback
  reason: string;
}

/** Fallback chains: if the primary capability's models are down, can another cover it? */
const FALLBACKS: Record<string, string[]> = {
  depth_collision: ['visual_odometry'],
  speed: ['visual_odometry'], // GPS/IMU primary handled outside; VO bridges dropouts
  speed_limit: ['sign_detect'],
};

export function resolveCapabilities(models: ModelEntry[], staleNames: Set<string> = new Set()): CapabilityStatus[] {
  const healthyCaps = new Set<string>();
  for (const m of models) {
    if (m.enabled && !staleNames.has(m.name)) healthyCaps.add(m.capability);
  }
  const caps = new Set<string>([...models.map((m) => m.capability), ...Object.keys(FALLBACKS)]);
  const out: CapabilityStatus[] = [];
  for (const cap of caps) {
    if (healthyCaps.has(cap)) {
      out.push({ capability: cap, available: true, degraded: false, reason: 'primary' });
      continue;
    }
    const fallback = (FALLBACKS[cap] ?? []).find((f) => healthyCaps.has(f));
    if (fallback) out.push({ capability: cap, available: true, degraded: true, reason: `fallback:${fallback}` });
    else out.push({ capability: cap, available: false, degraded: false, reason: 'unavailable' });
  }
  return out;
}
