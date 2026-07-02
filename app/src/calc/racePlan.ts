/**
 * Race-pacing plan generator (features 1–8). Pure + testable.
 * Given a distance and target time, produce per-step target splits — even or negative.
 */
export interface PlanSplit {
  km: number; // cumulative distance (or mi, caller decides the unit)
  splitSec: number; // time for this segment
  cumSec: number; // cumulative time at this mark
  paceSecPerUnit: number; // pace for this segment
}

export function formatPaceMMSS(secPerUnit: number): string {
  const s = Math.round(secPerUnit);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export function formatClock(sec: number): string {
  const s = Math.round(sec);
  const h = Math.floor(s / 3600), m = Math.floor((s % 3600) / 60), ss = s % 60;
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${String(ss).padStart(2, '0')}` : `${m}:${String(ss).padStart(2, '0')}`;
}

export const RACE_PRESETS_KM: { label: string; km: number }[] = [
  { label: '5K', km: 5 },
  { label: '10K', km: 10 },
  { label: 'Half', km: 21.0975 },
  { label: 'Marathon', km: 42.195 },
];

/** Even-paced plan: each segment shares the same pace. */
export function evenSplitPlan(distanceUnits: number, targetSec: number, stepUnits = 1): PlanSplit[] {
  return rampPlan(distanceUnits, targetSec, stepUnits, 0);
}

/**
 * Negative-split plan: starts `biasFrac` slower than average and finishes the same
 * amount faster, so the second half is quicker while the total still equals the target.
 */
export function negativeSplitPlan(distanceUnits: number, targetSec: number, stepUnits = 1, biasFrac = 0.05): PlanSplit[] {
  return rampPlan(distanceUnits, targetSec, stepUnits, biasFrac);
}

function rampPlan(distanceUnits: number, targetSec: number, stepUnits: number, biasFrac: number): PlanSplit[] {
  if (distanceUnits <= 0 || targetSec <= 0 || stepUnits <= 0) return [];
  const avgPace = targetSec / distanceUnits; // sec per unit
  const out: PlanSplit[] = [];
  let cum = 0;
  let covered = 0;
  while (covered < distanceUnits - 1e-9) {
    const seg = Math.min(stepUnits, distanceUnits - covered);
    const mid = (covered + seg / 2) / distanceUnits; // 0..1 through the race
    const pace = avgPace * (1 + biasFrac * (1 - 2 * mid)); // slow→fast
    const splitSec = pace * seg;
    cum += splitSec;
    covered += seg;
    out.push({ km: +covered.toFixed(2), splitSec: Math.round(splitSec), cumSec: Math.round(cum), paceSecPerUnit: Math.round(pace) });
  }
  return out;
}

/** Total planned time (validation: ≈ target). */
export function planTotalSec(plan: PlanSplit[]): number {
  return plan.length ? plan[plan.length - 1].cumSec : 0;
}

/** Shareable plain-text plan. */
export function formatPlanText(plan: PlanSplit[], label: string, unit: 'km' | 'mi'): string {
  const lines = [`🏁 ${label} race plan — target ${formatClock(planTotalSec(plan))}`];
  for (const p of plan) lines.push(`${p.km} ${unit}: ${formatClock(p.cumSec)} (${formatPaceMMSS(p.paceSecPerUnit)}/${unit})`);
  return lines.join('\n');
}
