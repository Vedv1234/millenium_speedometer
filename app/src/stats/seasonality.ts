import type { TripSummary } from '../storage/trips';

/**
 * Distance by meteorological season (feature 6). Pure + testable.
 * Northern-hemisphere months: Dec–Feb winter, Mar–May spring, Jun–Aug summer, Sep–Nov autumn.
 */
export interface SeasonStat {
  season: 'Winter' | 'Spring' | 'Summer' | 'Autumn';
  distanceM: number;
  trips: number;
}

const SEASONS: SeasonStat['season'][] = ['Winter', 'Spring', 'Summer', 'Autumn'];

function seasonOf(month: number): number {
  if (month === 11 || month <= 1) return 0; // Dec, Jan, Feb
  if (month <= 4) return 1; // Mar–May
  if (month <= 7) return 2; // Jun–Aug
  return 3; // Sep–Nov
}

export function distanceBySeason(trips: TripSummary[]): SeasonStat[] {
  const out: SeasonStat[] = SEASONS.map((season) => ({ season, distanceM: 0, trips: 0 }));
  for (const t of trips) {
    const d = new Date(t.startedUtc);
    if (isNaN(d.getTime())) continue;
    const s = out[seasonOf(d.getMonth())];
    s.distanceM += t.distanceM;
    s.trips += 1;
  }
  return out.map((s) => ({ ...s, distanceM: Math.round(s.distanceM) }));
}
