import type { TripSummary } from '../storage/trips';

/**
 * Activity feed: trips + auto-detected PRs and lifetime milestones, merged
 * chronologically (features 1–8). Pure + testable.
 */
export type FeedKind = 'trip' | 'pr' | 'milestone';
export interface FeedItem {
  t: number; // ms epoch
  kind: FeedKind;
  title: string;
  subtitle: string;
  icon: string;
}

export function feedIcon(kind: FeedKind): string {
  return kind === 'pr' ? '🏆' : kind === 'milestone' ? '🎯' : '🏃';
}

/** Which all-time records this trip set, considering only trips before it (chronological). */
export function tripPRBadges(trip: TripSummary, priorTrips: TripSummary[]): string[] {
  if (priorTrips.length === 0) return [];
  const maxOf = (sel: (t: TripSummary) => number) => Math.max(...priorTrips.map(sel));
  const badges: string[] = [];
  if (trip.distanceM > maxOf((t) => t.distanceM)) badges.push('distance');
  if (trip.maxSpeedMps > maxOf((t) => t.maxSpeedMps)) badges.push('top speed');
  if (trip.durationMs > maxOf((t) => t.durationMs)) badges.push('duration');
  if (trip.elevationGainM > maxOf((t) => t.elevationGainM)) badges.push('climb');
  return badges;
}

/** One feed item per trip, with a PR subtitle when it set a record. */
export function tripFeedItems(trips: TripSummary[]): FeedItem[] {
  const chrono = [...trips]
    .filter((t) => !isNaN(new Date(t.startedUtc).getTime()))
    .sort((a, b) => new Date(a.startedUtc).getTime() - new Date(b.startedUtc).getTime());
  const items: FeedItem[] = [];
  for (let i = 0; i < chrono.length; i++) {
    const t = chrono[i];
    const ts = new Date(t.startedUtc).getTime();
    const km = (t.distanceM / 1000).toFixed(1);
    items.push({ t: ts, kind: 'trip', title: t.name || `${t.mode} trip`, subtitle: `${km} km · ${Math.round(t.durationMs / 60000)} min`, icon: feedIcon('trip') });
    const prs = tripPRBadges(t, chrono.slice(0, i));
    if (prs.length) items.push({ t: ts + 1, kind: 'pr', title: 'New personal record', subtitle: prs.join(', '), icon: feedIcon('pr') });
  }
  return items;
}

/** Lifetime distance-milestone crossings as feed items. */
export function milestoneFeedItems(trips: TripSummary[], stepKm = 100): FeedItem[] {
  const chrono = [...trips]
    .filter((t) => !isNaN(new Date(t.startedUtc).getTime()))
    .sort((a, b) => new Date(a.startedUtc).getTime() - new Date(b.startedUtc).getTime());
  const items: FeedItem[] = [];
  let cumKm = 0;
  let next = stepKm;
  for (const t of chrono) {
    cumKm += t.distanceM / 1000;
    while (cumKm >= next) {
      items.push({ t: new Date(t.startedUtc).getTime() + 2, kind: 'milestone', title: `${next} km lifetime`, subtitle: 'milestone reached', icon: feedIcon('milestone') });
      next += stepKm;
    }
  }
  return items;
}

/** Merge all feed items, newest first, capped at `limit`. */
export function buildActivityFeed(trips: TripSummary[], limit = 25): FeedItem[] {
  return [...tripFeedItems(trips), ...milestoneFeedItems(trips)]
    .sort((a, b) => b.t - a.t)
    .slice(0, limit);
}

/** Human period bucket for a timestamp. */
export function feedPeriodLabel(t: number, now = Date.now()): string {
  const days = Math.floor((startOfDay(now) - startOfDay(t)) / 86400000);
  if (days <= 0) return 'Today';
  if (days === 1) return 'Yesterday';
  if (days < 7) return 'This week';
  if (days < 30) return 'This month';
  return 'Earlier';
}

function startOfDay(ms: number): number {
  const d = new Date(ms);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
}

export interface FeedSection { label: string; items: FeedItem[]; }

/** Group feed items into period sections, preserving newest-first order. */
export function groupFeed(items: FeedItem[], now = Date.now()): FeedSection[] {
  const sections: FeedSection[] = [];
  for (const it of items) {
    const label = feedPeriodLabel(it.t, now);
    let sec = sections.find((s) => s.label === label);
    if (!sec) { sec = { label, items: [] }; sections.push(sec); }
    sec.items.push(it);
  }
  return sections;
}
