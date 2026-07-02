import type { TripSummary } from '../storage/trips';

/**
 * Yearly distance goal tracking + projection (feature 3). Pure + testable.
 */
export interface YearlyProjection {
  soFarKm: number;
  projectedKm: number; // linear projection to year end at current pace
  goalKm: number;
  onTrack: boolean;
  remainingKm: number; // to hit goal
  dailyTargetKm: number; // km/day needed for the rest of the year
}

function isLeap(y: number): boolean {
  return (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
}

export function yearlyProjection(trips: TripSummary[], goalKm: number, now = Date.now()): YearlyProjection {
  const ref = new Date(now);
  const y = ref.getFullYear();
  const daysInYear = isLeap(y) ? 366 : 365;
  const startOfYear = new Date(y, 0, 1).getTime();
  const dayOfYear = Math.floor((now - startOfYear) / 86400000) + 1;
  let soFarM = 0;
  for (const t of trips) {
    const d = new Date(t.startedUtc);
    if (!isNaN(d.getTime()) && d.getFullYear() === y) soFarM += t.distanceM;
  }
  const soFarKm = +(soFarM / 1000).toFixed(1);
  const projectedKm = dayOfYear > 0 ? Math.round((soFarKm / dayOfYear) * daysInYear) : 0;
  const remainingKm = Math.max(0, goalKm - soFarKm);
  const daysLeft = Math.max(1, daysInYear - dayOfYear);
  return {
    soFarKm,
    projectedKm,
    goalKm,
    onTrack: goalKm > 0 && projectedKm >= goalKm,
    remainingKm: +remainingKm.toFixed(1),
    dailyTargetKm: +(remainingKm / daysLeft).toFixed(2),
  };
}
