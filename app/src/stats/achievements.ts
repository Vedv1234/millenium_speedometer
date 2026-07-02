import type { TripSummary } from '../storage/trips';
import { currentAndLongestActiveStreak } from './timeAggregate';

/**
 * Achievement / badge system (feature 1). Pure + testable over trip summaries.
 * Each badge has tiered targets; progress is the fraction toward the next unearned tier.
 */
export interface Badge {
  key: string;
  title: string;
  earned: boolean;
  tier: number; // highest tier reached (0 = none)
  value: number; // current metric value
  next: number | null; // next target, null if maxed
  progress: number; // 0..1 toward next tier
}

interface BadgeDef {
  key: string;
  title: string;
  tiers: number[];
  metric: (t: TripSummary[]) => number;
  fmt?: (v: number) => string;
}

const DEFS: BadgeDef[] = [
  { key: 'distance', title: 'Lifetime distance (km)', tiers: [100, 500, 1000, 5000], metric: (t) => t.reduce((a, b) => a + b.distanceM, 0) / 1000 },
  { key: 'trips', title: 'Trips logged', tiers: [10, 50, 100, 500], metric: (t) => t.length },
  { key: 'longest', title: 'Longest single trip (km)', tiers: [25, 50, 100, 160], metric: (t) => Math.max(0, ...t.map((x) => x.distanceM)) / 1000 },
  { key: 'topspeed', title: 'Top speed (km/h)', tiers: [50, 80, 120, 160], metric: (t) => Math.max(0, ...t.map((x) => x.maxSpeedMps)) * 3.6 },
  { key: 'climb', title: 'Biggest climb (m)', tiers: [250, 500, 1000, 2000], metric: (t) => Math.max(0, ...t.map((x) => x.elevationGainM)) },
  { key: 'streak', title: 'Longest daily streak', tiers: [3, 7, 14, 30], metric: (t) => currentAndLongestActiveStreak(t).longest },
];

function evalDef(def: BadgeDef, trips: TripSummary[]): Badge {
  const value = +def.metric(trips).toFixed(1);
  let tier = 0;
  for (let i = 0; i < def.tiers.length; i++) if (value >= def.tiers[i]) tier = i + 1;
  const next = tier < def.tiers.length ? def.tiers[tier] : null;
  const prev = tier > 0 ? def.tiers[tier - 1] : 0;
  const progress = next != null ? Math.max(0, Math.min(1, (value - prev) / (next - prev))) : 1;
  return { key: def.key, title: def.title, earned: tier > 0, tier, value, next, progress: +progress.toFixed(2) };
}

/** Evaluate every badge against the full trip history. */
export function evaluateAchievements(trips: TripSummary[]): Badge[] {
  return DEFS.map((d) => evalDef(d, trips));
}

/** Count of badges with at least one tier earned. */
export function earnedBadgeCount(trips: TripSummary[]): number {
  return evaluateAchievements(trips).filter((b) => b.earned).length;
}
