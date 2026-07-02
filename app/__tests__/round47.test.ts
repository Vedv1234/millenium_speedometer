import { tripPRBadges, tripFeedItems, milestoneFeedItems, buildActivityFeed, feedPeriodLabel, groupFeed, feedIcon } from '../src/feed/build';
import type { TripSummary } from '../src/storage/trips';

const summary = (id: string, over: Partial<TripSummary> = {}): TripSummary => ({
  id, startedUtc: '2026-06-10T08:00:00', durationMs: 1800000, distanceM: 10000, maxSpeedMps: 12,
  avgSpeedMps: 6, elevationGainM: 0, mode: 'run', smoothnessScore: 100, ...over,
});

describe('PR detection (chronological)', () => {
  it('flags records vs only earlier trips', () => {
    const prior = [summary('a', { distanceM: 5000, maxSpeedMps: 8 })];
    expect(tripPRBadges(summary('b', { distanceM: 9000, maxSpeedMps: 7 }), prior)).toEqual(['distance']);
    expect(tripPRBadges(summary('first', { distanceM: 9000 }), [])).toEqual([]); // first trip: no PR
  });
});

describe('feed items', () => {
  it('emits a trip item, plus a PR item when a record is set', () => {
    const trips = [
      summary('1', { startedUtc: '2026-06-01T08:00:00', distanceM: 5000 }),
      summary('2', { startedUtc: '2026-06-05T08:00:00', distanceM: 12000 }), // distance PR
    ];
    const items = tripFeedItems(trips);
    expect(items.filter((i) => i.kind === 'trip')).toHaveLength(2);
    expect(items.some((i) => i.kind === 'pr' && i.subtitle.includes('distance'))).toBe(true);
  });
  it('emits lifetime milestone items', () => {
    const trips = [
      summary('1', { startedUtc: '2026-06-01T08:00:00', distanceM: 60000 }),
      summary('2', { startedUtc: '2026-06-05T08:00:00', distanceM: 60000 }), // cum 120 → 100km milestone
    ];
    const ms = milestoneFeedItems(trips, 100);
    expect(ms).toHaveLength(1);
    expect(ms[0].title).toContain('100 km');
  });
});

describe('build & group', () => {
  it('merges newest-first and caps at limit', () => {
    const trips = Array.from({ length: 30 }, (_, i) => summary(`t${i}`, { startedUtc: `2026-06-${String(i + 1).padStart(2, '0')}T08:00:00` }));
    const feed = buildActivityFeed(trips, 10);
    expect(feed.length).toBeLessThanOrEqual(10);
    for (let i = 1; i < feed.length; i++) expect(feed[i].t).toBeLessThanOrEqual(feed[i - 1].t);
  });
  it('period labels and grouping', () => {
    const now = new Date('2026-06-15T12:00:00').getTime();
    expect(feedPeriodLabel(now, now)).toBe('Today');
    expect(feedPeriodLabel(now - 86400000, now)).toBe('Yesterday');
    expect(feedPeriodLabel(now - 10 * 86400000, now)).toBe('This month');
    const sections = groupFeed([{ t: now, kind: 'trip', title: 'x', subtitle: '', icon: '🏃' }, { t: now - 86400000, kind: 'trip', title: 'y', subtitle: '', icon: '🏃' }], now);
    expect(sections.map((s) => s.label)).toEqual(['Today', 'Yesterday']);
  });
  it('icons per kind', () => {
    expect(feedIcon('pr')).toBe('🏆');
    expect(feedIcon('milestone')).toBe('🎯');
    expect(feedIcon('trip')).toBe('🏃');
  });
});
