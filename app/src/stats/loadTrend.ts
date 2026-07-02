import type { TripSummary } from '../storage/trips';

/**
 * Fitness/fatigue/form trend (features 9). Pure + testable.
 *
 * We don't store per-trip TSS in the lightweight summary, so we derive an honest
 * daily training-impulse heuristic from duration × an intensity proxy (avg speed
 * relative to a per-mode reference), then run the standard CTL/ATL exponentially
 * weighted averages used by training-load models.
 */

const MODE_REF_MPS: Record<string, number> = {
  still: 1, walk: 1.4, run: 3.3, bike: 6.5, vehicle: 15,
};

/** Heuristic training impulse for one trip (roughly comparable to TSS). */
export function tripImpulse(t: TripSummary): number {
  const ref = MODE_REF_MPS[t.mode] ?? 5;
  const intensity = ref > 0 ? t.avgSpeedMps / ref : 1;
  const minutes = t.durationMs / 60000;
  return +(minutes * Math.max(0.2, intensity) * intensity).toFixed(1);
}

export interface FitnessPoint {
  day: number; // days since epoch
  ctl: number; // chronic (fitness), 42-day EWMA
  atl: number; // acute (fatigue), 7-day EWMA
  tsb: number; // form = ctl - atl
}

/** Daily CTL/ATL/TSB series over the trip history. */
export function loadTrend(trips: TripSummary[], now = Date.now()): FitnessPoint[] {
  if (trips.length === 0) return [];
  const byDay = new Map<number, number>();
  for (const t of trips) {
    const d = new Date(t.startedUtc);
    if (isNaN(d.getTime())) continue;
    const day = Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000);
    byDay.set(day, (byDay.get(day) ?? 0) + tripImpulse(t));
  }
  if (byDay.size === 0) return [];
  const days = [...byDay.keys()].sort((a, b) => a - b);
  const start = days[0];
  const end = Math.floor(now / 86400000);
  const ctlK = 2 / (42 + 1);
  const atlK = 2 / (7 + 1);
  let ctl = 0, atl = 0;
  const out: FitnessPoint[] = [];
  for (let day = start; day <= end; day++) {
    const load = byDay.get(day) ?? 0;
    ctl = ctl + ctlK * (load - ctl);
    atl = atl + atlK * (load - atl);
    out.push({ day, ctl: +ctl.toFixed(1), atl: +atl.toFixed(1), tsb: +(ctl - atl).toFixed(1) });
  }
  return out;
}

export interface FitnessSummary {
  fitness: number; // latest CTL
  fatigue: number; // latest ATL
  form: number; // latest TSB
  trendUp: boolean; // CTL rising vs 7 days ago
}

/** Latest fitness/fatigue/form snapshot from the trend. */
export function fitnessSummary(trips: TripSummary[], now = Date.now()): FitnessSummary {
  const series = loadTrend(trips, now);
  if (series.length === 0) return { fitness: 0, fatigue: 0, form: 0, trendUp: false };
  const last = series[series.length - 1];
  const prior = series[Math.max(0, series.length - 8)];
  return { fitness: last.ctl, fatigue: last.atl, form: last.tsb, trendUp: last.ctl >= prior.ctl };
}
