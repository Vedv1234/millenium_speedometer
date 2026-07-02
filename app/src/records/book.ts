import { Trip } from '../types';
import { fastestForDistanceSec } from '../stats/bestSegment';

/**
 * Persistent all-time records book (features 1–6). Pure + testable.
 * Time records (fastest splits) improve when lower; value records (speed/distance/climb)
 * improve when higher.
 */
export interface RecordEntry {
  value: number; // seconds for time records; m/s, m, m for the others
  tripId: string;
  date: string; // ISO
}
export type RecordBook = Record<string, RecordEntry>;

export function emptyRecordBook(): RecordBook {
  return {};
}

const TIME_DISTANCES: { key: string; m: number }[] = [
  { key: '1k', m: 1000 },
  { key: '5k', m: 5000 },
  { key: '10k', m: 10000 },
  { key: 'half', m: 21097.5 },
];

const TIME_KEYS = new Set(TIME_DISTANCES.map((d) => d.key));
export function isTimeRecord(key: string): boolean {
  return TIME_KEYS.has(key);
}

const LABELS: Record<string, string> = {
  '1k': 'Fastest 1 km', '5k': 'Fastest 5 km', '10k': 'Fastest 10 km', half: 'Fastest half',
  maxSpeed: 'Top speed', distance: 'Longest distance', climb: 'Biggest climb',
};
export function recordLabel(key: string): string {
  return LABELS[key] ?? key;
}

/** Candidate record values from one trip (only includes computable ones). */
export function tripRecordCandidates(trip: Trip): Record<string, number> {
  const out: Record<string, number> = {};
  for (const d of TIME_DISTANCES) {
    const sec = fastestForDistanceSec(trip, d.m);
    if (sec != null) out[d.key] = sec;
  }
  if (trip.maxSpeedMps > 0) out.maxSpeed = trip.maxSpeedMps;
  if (trip.distanceM > 0) out.distance = trip.distanceM;
  if (trip.elevationGainM > 0) out.climb = trip.elevationGainM;
  return out;
}

export interface MergeResult {
  book: RecordBook;
  improved: string[];
}

/** Merge a trip's candidates into the book, returning the keys that set new records. */
export function mergeRecords(book: RecordBook, candidates: Record<string, number>, tripId: string, date: string): MergeResult {
  const next: RecordBook = { ...book };
  const improved: string[] = [];
  for (const [key, value] of Object.entries(candidates)) {
    const cur = next[key];
    const better = !cur || (isTimeRecord(key) ? value < cur.value : value > cur.value);
    if (better) {
      next[key] = { value, tripId, date };
      improved.push(key);
    }
  }
  return { book: next, improved };
}
