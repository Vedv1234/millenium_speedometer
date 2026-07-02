import { RecordBook, recordLabel } from './book';

/**
 * Records insights: freshness/staleness (features 5–8). Pure + testable.
 */
export interface DatedRecord {
  key: string;
  date: string;
  daysAgo: number;
}

function daysAgo(dateIso: string, now: number): number {
  const t = new Date(dateIso).getTime();
  return isNaN(t) ? Infinity : Math.floor((now - t) / 86400000);
}

/** The most recently set record, or null. */
export function freshestPr(book: RecordBook, now = Date.now()): DatedRecord | null {
  let best: DatedRecord | null = null;
  for (const [key, e] of Object.entries(book)) {
    const d = daysAgo(e.date, now);
    if (!best || d < best.daysAgo) best = { key, date: e.date, daysAgo: d };
  }
  return best;
}

/** Days since the most recent PR (Infinity if none). */
export function daysSinceLastPr(book: RecordBook, now = Date.now()): number {
  const f = freshestPr(book, now);
  return f ? f.daysAgo : Infinity;
}

/** Records not improved in at least `days` days — ripe to attack. */
export function stalePrs(book: RecordBook, days = 90, now = Date.now()): DatedRecord[] {
  return Object.entries(book)
    .map(([key, e]) => ({ key, date: e.date, daysAgo: daysAgo(e.date, now) }))
    .filter((r) => r.daysAgo >= days)
    .sort((a, b) => b.daysAgo - a.daysAgo);
}

/** Human insight lines about record freshness. */
export function prInsights(book: RecordBook, now = Date.now()): string[] {
  const out: string[] = [];
  const f = freshestPr(book, now);
  if (f) out.push(f.daysAgo <= 7 ? `Fresh PR: ${recordLabel(f.key)} (${f.daysAgo}d ago).` : `Last PR was ${f.daysAgo} days ago.`);
  const stale = stalePrs(book, 90, now);
  if (stale.length) out.push(`Ripe to beat: ${recordLabel(stale[0].key)} (set ${stale[0].daysAgo}d ago).`);
  return out;
}
