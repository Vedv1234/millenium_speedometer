import { hasNote, noteWordCount, notePreview, journalEntries, journalStats, moodEmoji } from '../src/stats/journal';
import { matchesQuery } from '../src/stats/search';
import type { TripSummary } from '../src/storage/trips';

const summary = (id: string, over: Partial<TripSummary> = {}): TripSummary => ({
  id, startedUtc: '2026-06-10T08:00:00', durationMs: 1800000, distanceM: 10000, maxSpeedMps: 12,
  avgSpeedMps: 6, elevationGainM: 0, mode: 'run', smoothnessScore: 100, ...over,
});

describe('journal note helpers', () => {
  it('hasNote ignores blank/whitespace notes', () => {
    expect(hasNote(summary('a', { note: 'felt great' }))).toBe(true);
    expect(hasNote(summary('b', { note: '   ' }))).toBe(false);
    expect(hasNote(summary('c'))).toBe(false);
  });
  it('counts words', () => {
    expect(noteWordCount('one two three')).toBe(3);
    expect(noteWordCount('  spaced   out  ')).toBe(2);
    expect(noteWordCount(undefined)).toBe(0);
    expect(noteWordCount('')).toBe(0);
  });
  it('previews with ellipsis', () => {
    expect(notePreview('short', 10)).toBe('short');
    expect(notePreview('abcdefghij', 5)).toBe('abcd…');
    expect(notePreview(undefined)).toBe('');
  });
  it('maps mood emoji', () => {
    expect(moodEmoji(1)).toBe('😣');
    expect(moodEmoji(5)).toBe('😄');
    expect(moodEmoji(0)).toBe('');
    expect(moodEmoji(undefined)).toBe('');
  });
});

describe('journal aggregation', () => {
  const trips = [
    summary('a', { note: 'easy run', startedUtc: '2026-06-10T08:00:00', feeling: 4 }),
    summary('b', { startedUtc: '2026-06-11T08:00:00' }),
    summary('c', { note: 'hard hilly effort today', startedUtc: '2026-06-12T08:00:00' }),
  ];
  it('returns only noted trips, newest first', () => {
    const e = journalEntries(trips);
    expect(e.map((t) => t.id)).toEqual(['c', 'a']);
  });
  it('aggregates stats', () => {
    const js = journalStats(trips);
    expect(js.entries).toBe(2);
    expect(js.totalWords).toBe(2 + 4);
    expect(js.withMood).toBe(1);
  });
});

describe('search includes notes', () => {
  it('matches a term that only appears in the note', () => {
    const t = summary('a', { name: 'Morning', note: 'rainy and windy' });
    expect(matchesQuery(t, 'rainy')).toBe(true);
    expect(matchesQuery(t, 'windy morning')).toBe(true);
    expect(matchesQuery(t, 'sunny')).toBe(false);
  });
});
