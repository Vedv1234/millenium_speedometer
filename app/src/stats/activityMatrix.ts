import type { TripSummary } from '../storage/trips';

/**
 * Weekday × time-of-day activity matrix (feature 10). Pure + testable.
 * Rows = Mon..Sun, columns = 6 four-hour slots (0–4, 4–8, … 20–24).
 */
export interface ActivityMatrix {
  rows: string[]; // weekday labels
  cols: string[]; // slot labels
  counts: number[][]; // [weekday][slot]
  max: number;
}

const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const SLOTS = ['0', '4', '8', '12', '16', '20'];

export function weekdayHourMatrix(trips: TripSummary[]): ActivityMatrix {
  const counts = DAYS.map(() => new Array(SLOTS.length).fill(0));
  let max = 0;
  for (const t of trips) {
    const d = new Date(t.startedUtc);
    if (isNaN(d.getTime())) continue;
    const row = (d.getDay() + 6) % 7; // Mon=0
    const col = Math.min(SLOTS.length - 1, Math.floor(d.getHours() / 4));
    counts[row][col] += 1;
    if (counts[row][col] > max) max = counts[row][col];
  }
  return { rows: DAYS, cols: SLOTS, counts, max };
}
