import { isTimeRecord } from './book';

/**
 * Personal-record progression log (features 1–6). Pure + testable.
 * Each time a record is broken we append an event, so a record's history shows how it
 * has improved over time.
 */
export interface PrEvent {
  key: string;
  value: number;
  date: string; // ISO
  tripId: string;
}
export type PrHistory = PrEvent[];

/** Events for the records a trip just set. */
export function buildPrEvents(improved: string[], candidates: Record<string, number>, tripId: string, date: string): PrEvent[] {
  return improved.filter((k) => candidates[k] != null).map((k) => ({ key: k, value: candidates[k], date, tripId }));
}

/** A record's events, oldest first. */
export function progressionFor(history: PrHistory, key: string): PrEvent[] {
  return history.filter((e) => e.key === key).sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
}

/** Improvement % from the first to the latest record of a type (positive = better). */
export function progressionImprovementPct(events: PrEvent[]): number {
  if (events.length < 2) return 0;
  const first = events[0].value, last = events[events.length - 1].value;
  if (first <= 0) return 0;
  const pct = isTimeRecord(events[0].key) ? ((first - last) / first) * 100 : ((last - first) / first) * 100;
  return +pct.toFixed(1);
}

/** How many times each record has been broken. */
export function prCountByKey(history: PrHistory): Record<string, number> {
  const out: Record<string, number> = {};
  for (const e of history) out[e.key] = (out[e.key] ?? 0) + 1;
  return out;
}

/** Distinct record keys present, by most-broken first. */
export function recordKeysByActivity(history: PrHistory): string[] {
  const counts = prCountByKey(history);
  return Object.keys(counts).sort((a, b) => counts[b] - counts[a]);
}

/** Downsampled value series for a progression sparkline (oldest→newest). */
export function progressionSparkline(events: PrEvent[], n = 12): number[] {
  const vals = events.map((e) => e.value);
  if (vals.length <= n) return vals;
  const out: number[] = [];
  const bucket = vals.length / n;
  for (let i = 0; i < n; i++) out.push(vals[Math.min(vals.length - 1, Math.floor(i * bucket))]);
  return out;
}
