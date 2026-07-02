import type { TripSummary } from '../storage/trips';

/**
 * Personal-record timeline (feature 11): the trip that first set each category record,
 * in the order the records were set. Pure + testable.
 */
export interface RecordEntry {
  category: 'distance' | 'topSpeed' | 'duration' | 'climb';
  label: string;
  value: number; // in base units (m, m/s, ms, m)
  date: string; // ISO start of the record-setting trip
}

type Sel = { category: RecordEntry['category']; label: string; sel: (t: TripSummary) => number };

const SELECTORS: Sel[] = [
  { category: 'distance', label: 'Longest distance', sel: (t) => t.distanceM },
  { category: 'topSpeed', label: 'Top speed', sel: (t) => t.maxSpeedMps },
  { category: 'duration', label: 'Longest duration', sel: (t) => t.durationMs },
  { category: 'climb', label: 'Biggest climb', sel: (t) => t.elevationGainM },
];

export function recordTimeline(trips: TripSummary[]): RecordEntry[] {
  const sorted = trips
    .filter((t) => !isNaN(new Date(t.startedUtc).getTime()))
    .sort((a, b) => new Date(a.startedUtc).getTime() - new Date(b.startedUtc).getTime());
  const out: RecordEntry[] = [];
  for (const s of SELECTORS) {
    let best = -Infinity;
    for (const t of sorted) {
      const v = s.sel(t);
      if (v > best) {
        best = v;
        // record set/raised here — keep only the latest (final all-time best with its date)
        const existingIdx = out.findIndex((e) => e.category === s.category);
        const entry: RecordEntry = { category: s.category, label: s.label, value: +v.toFixed(2), date: t.startedUtc };
        if (existingIdx >= 0) out[existingIdx] = entry;
        else out.push(entry);
      }
    }
  }
  return out.sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
}
