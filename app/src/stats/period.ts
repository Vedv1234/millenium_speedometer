import type { TripSummary } from '../storage/trips';

/** Stats period selector (feature 5). */
export type StatsPeriod = 'week' | 'month' | 'year' | 'all';

export const PERIODS: StatsPeriod[] = ['week', 'month', 'year', 'all'];

/** Filter trip summaries to those started within the period, counting back from `now`. */
export function filterByPeriod(trips: TripSummary[], period: StatsPeriod, now = Date.now()): TripSummary[] {
  if (period === 'all') return trips;
  const cutoff = new Date(now);
  if (period === 'week') cutoff.setDate(cutoff.getDate() - 7);
  else if (period === 'month') cutoff.setMonth(cutoff.getMonth() - 1);
  else cutoff.setFullYear(cutoff.getFullYear() - 1);
  return trips.filter((t) => new Date(t.startedUtc).getTime() >= cutoff.getTime());
}
