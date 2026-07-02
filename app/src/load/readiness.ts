import type { TripSummary } from '../storage/trips';
import { tripImpulse } from '../stats/loadTrend';

/**
 * Acute:chronic workload (ACWR) + readiness (features 1–8). Pure + testable.
 * ACWR is a widely-used injury-risk signal: the ratio of recent (7-day) training load
 * to the longer-term (28-day) average. ~0.8–1.3 is the "sweet spot".
 */

/** Per-day total training impulse for the last `days` days (oldest→newest). */
export function dailyLoadSeries(trips: TripSummary[], days = 28, now = Date.now()): number[] {
  const out = new Array(days).fill(0);
  for (const t of trips) {
    const ts = new Date(t.startedUtc).getTime();
    if (isNaN(ts)) continue;
    const idx = days - 1 - Math.floor((now - ts) / 86400000);
    if (idx >= 0 && idx < days) out[idx] += tripImpulse(t);
  }
  return out.map((v) => +v.toFixed(1));
}

/** Per-week total load for the last `weeks` weeks (oldest→newest). */
export function weeklyLoadSeries(trips: TripSummary[], weeks = 6, now = Date.now()): number[] {
  const out = new Array(weeks).fill(0);
  for (const t of trips) {
    const ts = new Date(t.startedUtc).getTime();
    if (isNaN(ts)) continue;
    const idx = weeks - 1 - Math.floor((now - ts) / (7 * 86400000));
    if (idx >= 0 && idx < weeks) out[idx] += tripImpulse(t);
  }
  return out.map((v) => Math.round(v));
}

export interface AcuteChronic {
  acute: number; // avg daily load, last 7 days
  chronic: number; // avg daily load, last 28 days
}

export function acuteChronicLoad(trips: TripSummary[], now = Date.now()): AcuteChronic {
  const d = dailyLoadSeries(trips, 28, now);
  const acute = d.slice(-7).reduce((a, b) => a + b, 0) / 7;
  const chronic = d.reduce((a, b) => a + b, 0) / 28;
  return { acute: +acute.toFixed(1), chronic: +chronic.toFixed(1) };
}

/** Acute:chronic workload ratio (0 if no chronic load yet). */
export function acwr(trips: TripSummary[], now = Date.now()): number {
  const { acute, chronic } = acuteChronicLoad(trips, now);
  return chronic > 0 ? +(acute / chronic).toFixed(2) : 0;
}

export type AcwrZone = 'none' | 'detraining' | 'optimal' | 'caution' | 'high-risk';

export function acwrZone(ratio: number): AcwrZone {
  if (ratio <= 0) return 'none';
  if (ratio < 0.8) return 'detraining';
  if (ratio <= 1.3) return 'optimal';
  if (ratio <= 1.5) return 'caution';
  return 'high-risk';
}

/** Count of "hard" sessions (RPE ≥ 7) in the last 7 days. */
export function hardDaysThisWeek(trips: TripSummary[], now = Date.now()): number {
  const cut = now - 7 * 86400000;
  return trips.filter((t) => (t.rpe ?? 0) >= 7 && new Date(t.startedUtc).getTime() >= cut).length;
}

/** Days since the last hard (RPE ≥ 7) session; Infinity if none. */
export function daysSinceLastHard(trips: TripSummary[], now = Date.now()): number {
  let latest = -Infinity;
  for (const t of trips) {
    if ((t.rpe ?? 0) >= 7) latest = Math.max(latest, new Date(t.startedUtc).getTime());
  }
  return latest === -Infinity ? Infinity : Math.floor((now - latest) / 86400000);
}

/**
 * Readiness 0–100: starts at 100, penalizes a high ACWR and a cluster of recent hard
 * days, and rewards recovery days since the last hard session.
 */
export function readinessScore(trips: TripSummary[], now = Date.now()): number {
  let score = 100;
  const ratio = acwr(trips, now);
  if (ratio > 1.5) score -= Math.min(40, (ratio - 1.5) * 80);
  else if (ratio > 1.3) score -= (ratio - 1.3) * 50;
  const hard = hardDaysThisWeek(trips, now);
  score -= Math.min(30, hard * 10);
  const rest = daysSinceLastHard(trips, now);
  if (rest !== Infinity && rest <= 3) score += rest * 3;
  return Math.round(Math.max(0, Math.min(100, score)));
}

export function readinessAdvice(score: number): string {
  if (score >= 80) return 'Fresh — good day for a hard session.';
  if (score >= 60) return 'Moderate — a steady effort is fine.';
  if (score >= 40) return 'Fatigued — keep it easy today.';
  return 'Run down — prioritize rest/recovery.';
}
