/**
 * Driving-risk fusion (round 87). Collapses every hazard signal — forward-collision TTC, red-light
 * run, lane departure, driver drowsiness/distraction, overspeed, low grip/visibility — into one
 * 0..1 risk score with the dominant hazard and a tier. This is the arbiter input that decides what
 * (if anything) to warn about. Each hazard contributes an independent 0..1 risk; the overall score
 * is a noisy-OR so multiple mild hazards still escalate. Pure + testable.
 */
import { RiskTier } from './types';
import { noisyOr } from './uncertainty';

export interface HazardInputs {
  collisionTtcSec?: number | null; // forward collision
  redLightOvershootM?: number; // can't-stop overshoot
  laneDeparture?: number; // 0..1
  drowsiness?: number; // 0..1
  distracted?: boolean;
  overspeedRatio?: number; // (speed-limit)/limit, >0 means over
  friction?: number; // 0.12..0.85
  visibility?: number; // 0..1
}

export interface Hazard {
  kind: string;
  risk: number; // 0..1
}

/** Map a TTC to risk: <2s critical, ramping from ~4s. */
function ttcRisk(ttc: number | null | undefined): number {
  if (ttc == null || ttc <= 0 || !Number.isFinite(ttc)) return 0;
  if (ttc >= 4) return 0;
  return Math.min(1, (4 - ttc) / 3); // 4s→0, 1s→1
}

export function hazards(input: HazardInputs): Hazard[] {
  const out: Hazard[] = [];
  out.push({ kind: 'collision', risk: ttcRisk(input.collisionTtcSec) });
  out.push({ kind: 'red_light', risk: input.redLightOvershootM && input.redLightOvershootM > 0 ? Math.min(1, input.redLightOvershootM / 20) : 0 });
  out.push({ kind: 'lane_departure', risk: Math.min(1, Math.max(0, input.laneDeparture ?? 0)) });
  out.push({ kind: 'drowsiness', risk: Math.min(1, Math.max(0, input.drowsiness ?? 0)) });
  out.push({ kind: 'distraction', risk: input.distracted ? 0.7 : 0 });
  out.push({ kind: 'overspeed', risk: input.overspeedRatio && input.overspeedRatio > 0 ? Math.min(1, input.overspeedRatio / 0.3) : 0 });
  const grip = input.friction != null ? Math.max(0, Math.min(1, (0.6 - input.friction) / 0.5)) : 0; // low grip → risk
  const vis = input.visibility != null ? Math.max(0, 1 - input.visibility) * 0.6 : 0;
  out.push({ kind: 'conditions', risk: Math.max(grip, vis) });
  return out;
}

export interface RiskResult {
  score: number; // 0..1
  tier: RiskTier;
  dominant: string; // highest-risk hazard kind
  hazards: Hazard[];
}

export function tierFor(score: number): RiskTier {
  if (score >= 0.8) return 'critical';
  if (score >= 0.55) return 'warning';
  if (score >= 0.3) return 'caution';
  if (score >= 0.1) return 'info';
  return 'none';
}

export function fuseRisk(input: HazardInputs): RiskResult {
  const hz = hazards(input);
  const score = noisyOr(hz.map((h) => h.risk));
  let dominant = 'none';
  let max = 0;
  for (const h of hz) if (h.risk > max) {
    max = h.risk;
    dominant = h.kind;
  }
  return { score, tier: tierFor(score), dominant: max > 0 ? dominant : 'none', hazards: hz };
}
