/**
 * Alert arbiter (round 87). With many hazards firing, blasting every warning at once is worse than
 * useless — the arbiter surfaces the single most-important alert, respects per-kind cooldowns so
 * the same warning doesn't repeat constantly, and suppresses lower-priority alerts while a higher
 * one is active. Pure + testable.
 */
import { RiskTier } from './types';

export interface AlertCandidate {
  kind: string;
  tier: RiskTier;
  message: string;
}

const TIER_RANK: Record<RiskTier, number> = { none: 0, info: 1, caution: 2, warning: 3, critical: 4 };

export interface SurfacedAlert extends AlertCandidate {
  rank: number;
}

export class AlertArbiter {
  private lastFired = new Map<string, number>();

  constructor(private readonly cooldownMs = 4000, private readonly minTier: RiskTier = 'caution') {}

  /**
   * Choose the alert to surface this tick: highest tier among candidates at/above minTier, not in
   * cooldown. Returns null if nothing qualifies. Records the fire time of the chosen alert.
   */
  select(candidates: AlertCandidate[], now: number): SurfacedAlert | null {
    const min = TIER_RANK[this.minTier];
    let best: SurfacedAlert | null = null;
    for (const c of candidates) {
      const rank = TIER_RANK[c.tier];
      if (rank < min) continue;
      const last = this.lastFired.get(c.kind);
      const inCooldown = last != null && now - last < this.cooldownMs;
      // Critical alerts bypass cooldown; others must wait it out.
      if (inCooldown && c.tier !== 'critical') continue;
      if (!best || rank > best.rank) best = { ...c, rank };
    }
    if (best) this.lastFired.set(best.kind, now);
    return best;
  }

  reset(): void {
    this.lastFired.clear();
  }
}
