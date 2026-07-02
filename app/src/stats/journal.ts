import type { TripSummary } from '../storage/trips';

/**
 * Trip-journal helpers over the note field (features 2–6). Pure + testable.
 */
export function hasNote(t: TripSummary): boolean {
  return !!(t.note && t.note.trim());
}

export function noteWordCount(note: string | undefined): number {
  const s = (note ?? '').trim();
  return s ? s.split(/\s+/).length : 0;
}

export function notePreview(note: string | undefined, maxLen = 120): string {
  const s = (note ?? '').trim();
  return s.length <= maxLen ? s : `${s.slice(0, maxLen - 1).trimEnd()}…`;
}

/** Trips that have a note, newest first. */
export function journalEntries(trips: TripSummary[]): TripSummary[] {
  return trips.filter(hasNote).sort((a, b) => new Date(b.startedUtc).getTime() - new Date(a.startedUtc).getTime());
}

export interface JournalStats {
  entries: number;
  totalWords: number;
  withMood: number;
}

export function journalStats(trips: TripSummary[]): JournalStats {
  const entries = journalEntries(trips);
  return {
    entries: entries.length,
    totalWords: entries.reduce((s, t) => s + noteWordCount(t.note), 0),
    withMood: entries.filter((t) => (t.feeling ?? 0) > 0).length,
  };
}

const MOODS = ['😣', '😕', '😐', '🙂', '😄'];
export function moodEmoji(feeling: number | undefined): string {
  if (!feeling || feeling < 1) return '';
  return MOODS[Math.min(5, Math.max(1, feeling)) - 1];
}
