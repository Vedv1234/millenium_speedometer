import type { TripSummary } from '../storage/trips';
import type { Gear } from '../storage/gear';
import type { BodyEntry } from '../body/log';
import type { PlannedWorkout } from '../plan/scheduled';
import { gearDistanceM, gearServiceDue } from '../gear/mileage';
import { latestWeight } from '../body/log';
import { acwr, acwrZone } from '../load/readiness';
import { streakAtRisk } from '../notify/nudges';
import { inactivityStatus } from '../stats/reminders';
import { planAdherence } from '../plan/scheduled';

/**
 * Recommendation engine (features 1–10): turns the app's many signals into a small,
 * prioritized list of actionable suggestions. Pure + testable — all inputs are passed in.
 */
export interface Recommendation {
  id: string;
  priority: number; // higher = more urgent
  icon: string;
  title: string;
  detail: string;
}

export interface RecommendInput {
  summaries: TripSummary[];
  gear: Gear[];
  body: BodyEntry[];
  planned: PlannedWorkout[];
  now?: number;
}

/** Gear that has reached its service interval. */
export function recGearService(gear: Gear[], summaries: TripSummary[]): Recommendation[] {
  const out: Recommendation[] = [];
  for (const g of gear) {
    if (g.retired || g.serviceIntervalM <= 0) continue;
    const { distanceM } = gearDistanceM(g.id, summaries);
    if (gearServiceDue(distanceM, g.serviceIntervalM).due) {
      out.push({ id: `gear-${g.id}`, priority: 70, icon: '🔧', title: `Service ${g.name}`, detail: `It's reached its ${Math.round(g.serviceIntervalM / 1000)} km service interval.` });
    }
  }
  return out;
}

/** No weight logged in over `staleDays`. */
export function recWeightStale(body: BodyEntry[], staleDays = 14, now = Date.now()): Recommendation | null {
  if (body.length === 0 || latestWeight(body) <= 0) return null;
  const latestT = Math.max(...body.map((e) => e.t));
  const days = Math.floor((now - latestT) / 86400000);
  if (days >= staleDays) {
    return { id: 'weight-stale', priority: 30, icon: '⚖️', title: 'Log your weight', detail: `It's been ${days} days — keep your power/calorie estimates accurate.` };
  }
  return null;
}

/** Training-load extremes from ACWR. */
export function recTrainingLoad(summaries: TripSummary[], now = Date.now()): Recommendation | null {
  const ratio = acwr(summaries, now);
  const zone = acwrZone(ratio);
  if (zone === 'high-risk') return { id: 'acwr-high', priority: 90, icon: '⚠️', title: 'Ease off — load spiking', detail: `Your acute:chronic load is ${ratio}. Consider an easy day or rest.` };
  if (zone === 'detraining') return { id: 'acwr-low', priority: 25, icon: '📈', title: 'Room to build', detail: `Load is light (ACWR ${ratio}) — you could safely add volume.` };
  return null;
}

export function buildRecommendations(input: RecommendInput): Recommendation[] {
  const now = input.now ?? Date.now();
  const recs: Recommendation[] = [...recGearService(input.gear, input.summaries)];

  const load = recTrainingLoad(input.summaries, now);
  if (load) recs.push(load);

  const weight = recWeightStale(input.body, 14, now);
  if (weight) recs.push(weight);

  const inact = inactivityStatus(input.summaries, 3, now);
  if (inact.due) recs.push({ id: 'inactive', priority: 60, icon: '🏃', title: 'Time to move', detail: inact.message });

  const sr = streakAtRisk(input.summaries, now);
  if (sr.atRisk) recs.push({ id: 'streak', priority: 50, icon: '🔥', title: 'Protect your streak', detail: `${sr.currentStreak}-day streak — a short session keeps it alive.` });

  if (input.planned.length > 0) {
    const adh = planAdherence(input.planned, input.summaries, now);
    if (adh.total >= 3 && adh.pct < 50) {
      recs.push({ id: 'plan', priority: 40, icon: '📋', title: 'Plan slipping', detail: `Only ${adh.pct}% of planned sessions done — adjust the plan or refocus.` });
    }
  }

  return recs.sort((a, b) => b.priority - a.priority);
}

export function topRecommendations(input: RecommendInput, n = 3): Recommendation[] {
  return buildRecommendations(input).slice(0, n);
}
