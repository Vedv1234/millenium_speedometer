import { useRef, useState, useCallback, useEffect } from 'react';
import { WorldState } from './worldState';
import { fuseRisk, RiskResult, HazardInputs } from './risk';
import { AlertArbiter, AlertCandidate, SurfacedAlert } from './alertArbiter';
import { RiskTier } from './types';

export interface DrivingIntelligence {
  risk: RiskResult;
  alert: SurfacedAlert | null;
}

const NO_RISK: RiskResult = { score: 0, tier: 'none', dominant: 'none', hazards: [] };

const ALERT_MESSAGE: Record<string, string> = {
  collision: 'Forward collision — brake',
  red_light: 'Red light — can’t stop',
  lane_departure: 'Lane departure',
  drowsiness: 'Drowsy — take a break',
  distraction: 'Eyes on the road',
  overspeed: 'Over the speed limit',
  conditions: 'Reduce speed for conditions',
};

/**
 * Top-level driving-intelligence hook (round 87). Sub-feature hooks (rounds 79–86) write their
 * outputs into one shared WorldState; this fuses them into a single driving-risk score and surfaces
 * the one most-important, de-duplicated, cooldown-respecting alert. Call `ingest` from each source
 * and `evaluate` once per tick. The arbiter prevents alert spam. Pure logic under the hood.
 */
export function useDrivingIntelligence(enabled: boolean) {
  const worldRef = useRef(new WorldState());
  const arbiterRef = useRef(new AlertArbiter(4000, 'caution'));
  const [intel, setIntel] = useState<DrivingIntelligence>({ risk: NO_RISK, alert: null });

  useEffect(() => {
    if (!enabled) {
      worldRef.current.reset();
      arbiterRef.current.reset();
      setIntel({ risk: NO_RISK, alert: null });
    }
  }, [enabled]);

  const ingest = useCallback((capability: string, value: unknown, confidence: number, t = Date.now()) => {
    worldRef.current.update(capability, value, confidence, t);
  }, []);

  const evaluate = useCallback((input: HazardInputs, now = Date.now()) => {
    if (!enabled) return;
    const risk = fuseRisk(input);
    const candidates: AlertCandidate[] = risk.hazards
      .filter((h) => h.risk > 0.1)
      .map((h) => ({ kind: h.kind, tier: tierForHazard(h.risk), message: ALERT_MESSAGE[h.kind] ?? h.kind }));
    const alert = arbiterRef.current.select(candidates, now);
    setIntel({ risk, alert });
  }, [enabled]);

  return { ...intel, world: worldRef.current, ingest, evaluate };
}

function tierForHazard(risk: number): RiskTier {
  if (risk >= 0.8) return 'critical';
  if (risk >= 0.55) return 'warning';
  if (risk >= 0.3) return 'caution';
  return 'info';
}
