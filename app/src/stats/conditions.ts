import type { TripSummary } from '../storage/trips';
import type { WeatherKind, SurfaceKind } from '../types';

/**
 * Analytics over logged conditions (features 2–7). All pure + testable.
 */
export interface ConditionSpeed {
  key: string;
  avgMps: number;
  trips: number;
}

function groupAvgSpeed<T extends string>(trips: TripSummary[], sel: (t: TripSummary) => T | undefined): ConditionSpeed[] {
  const map = new Map<string, { sum: number; n: number }>();
  for (const t of trips) {
    const k = sel(t);
    if (!k || t.avgSpeedMps <= 0) continue;
    const e = map.get(k) ?? { sum: 0, n: 0 };
    e.sum += t.avgSpeedMps;
    e.n += 1;
    map.set(k, e);
  }
  return [...map.entries()]
    .map(([key, e]) => ({ key, avgMps: +(e.sum / e.n).toFixed(2), trips: e.n }))
    .sort((a, b) => b.avgMps - a.avgMps);
}

export function speedByWeather(trips: TripSummary[]): ConditionSpeed[] {
  return groupAvgSpeed(trips, (t) => t.weather);
}

export function speedBySurface(trips: TripSummary[]): ConditionSpeed[] {
  return groupAvgSpeed(trips, (t) => t.surface);
}

/** % difference of a weather's average speed vs the overall average (negative = slower). */
export function weatherImpact(trips: TripSummary[], weather: WeatherKind): number {
  const all = trips.filter((t) => t.avgSpeedMps > 0);
  const cond = all.filter((t) => t.weather === weather);
  if (cond.length === 0 || all.length === 0) return 0;
  const overall = all.reduce((s, t) => s + t.avgSpeedMps, 0) / all.length;
  const condAvg = cond.reduce((s, t) => s + t.avgSpeedMps, 0) / cond.length;
  return overall > 0 ? Math.round(((condAvg - overall) / overall) * 100) : 0;
}

/** The weather with the highest average speed, or null. */
export function bestConditions(trips: TripSummary[]): ConditionSpeed | null {
  const byW = speedByWeather(trips);
  return byW.length ? byW[0] : null;
}

export function averageFeeling(trips: TripSummary[]): number {
  const rated = trips.filter((t) => (t.feeling ?? 0) > 0);
  if (rated.length === 0) return 0;
  return +(rated.reduce((s, t) => s + (t.feeling as number), 0) / rated.length).toFixed(1);
}

/** Average feeling (1–5) grouped by weather. */
export function feelingByWeather(trips: TripSummary[]): { weather: string; avgFeeling: number; trips: number }[] {
  const map = new Map<string, { sum: number; n: number }>();
  for (const t of trips) {
    if (!t.weather || !(t.feeling ?? 0)) continue;
    const e = map.get(t.weather) ?? { sum: 0, n: 0 };
    e.sum += t.feeling as number;
    e.n += 1;
    map.set(t.weather, e);
  }
  return [...map.entries()].map(([weather, e]) => ({ weather, avgFeeling: +(e.sum / e.n).toFixed(1), trips: e.n }));
}

/** Counts of trips per logged weather (distribution). */
export function conditionCounts(trips: TripSummary[]): { key: WeatherKind | SurfaceKind | string; count: number }[] {
  const map = new Map<string, number>();
  for (const t of trips) if (t.weather) map.set(t.weather, (map.get(t.weather) ?? 0) + 1);
  return [...map.entries()].map(([key, count]) => ({ key, count })).sort((a, b) => b.count - a.count);
}
