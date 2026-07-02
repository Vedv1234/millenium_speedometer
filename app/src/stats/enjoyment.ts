import type { TripSummary } from '../storage/trips';

/**
 * What you enjoy: correlate the logged "feeling" rating with mode, distance and weather
 * (features 4–6). Pure + testable.
 */
function avgFeeling(trips: TripSummary[]): number {
  const rated = trips.filter((t) => (t.feeling ?? 0) > 0);
  if (rated.length === 0) return 0;
  return +(rated.reduce((s, t) => s + (t.feeling as number), 0) / rated.length).toFixed(2);
}

export interface FeelingGroup { key: string; avgFeeling: number; trips: number; }

export function feelingByMode(trips: TripSummary[]): FeelingGroup[] {
  const by = new Map<string, TripSummary[]>();
  for (const t of trips) {
    if (!(t.feeling ?? 0)) continue;
    const a = by.get(t.mode) ?? [];
    a.push(t);
    by.set(t.mode, a);
  }
  return [...by.entries()].map(([key, a]) => ({ key, avgFeeling: avgFeeling(a), trips: a.length })).sort((x, y) => y.avgFeeling - x.avgFeeling);
}

/** Average feeling grouped into distance bands (km). */
export function feelingByDistanceBand(trips: TripSummary[]): FeelingGroup[] {
  const bands: { key: string; min: number; max: number }[] = [
    { key: '0–5 km', min: 0, max: 5000 },
    { key: '5–15 km', min: 5000, max: 15000 },
    { key: '15–40 km', min: 15000, max: 40000 },
    { key: '40+ km', min: 40000, max: Infinity },
  ];
  return bands
    .map((b) => {
      const a = trips.filter((t) => (t.feeling ?? 0) > 0 && t.distanceM >= b.min && t.distanceM < b.max);
      return { key: b.key, avgFeeling: avgFeeling(a), trips: a.length };
    })
    .filter((g) => g.trips > 0);
}

/** Short, human insights about what correlates with enjoyment. */
export function enjoymentInsights(trips: TripSummary[]): string[] {
  const rated = trips.filter((t) => (t.feeling ?? 0) > 0);
  if (rated.length < 3) return ['Rate how a few trips felt to unlock enjoyment insights.'];
  const out: string[] = [];
  const modes = feelingByMode(trips);
  if (modes.length >= 2) out.push(`You enjoy ${modes[0].key} most (avg ${modes[0].avgFeeling}/5).`);
  const bands = feelingByDistanceBand(trips);
  if (bands.length >= 2) {
    const best = bands.reduce((a, b) => (b.avgFeeling > a.avgFeeling ? b : a));
    out.push(`Your favourite distance range is ${best.key} (avg ${best.avgFeeling}/5).`);
  }
  const byW = new Map<string, TripSummary[]>();
  for (const t of rated) if (t.weather) { const a = byW.get(t.weather) ?? []; a.push(t); byW.set(t.weather, a); }
  if (byW.size >= 2) {
    let bestW = '', bestV = -1;
    for (const [w, a] of byW) { const v = avgFeeling(a); if (v > bestV) { bestV = v; bestW = w; } }
    out.push(`You rate ${bestW} weather highest (avg ${bestV}/5).`);
  }
  return out;
}
