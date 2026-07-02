import type { TripSummary } from '../storage/trips';
import type { TransportMode, WeatherKind } from '../types';

/**
 * Saved-filter "smart collections" (features 1–6). Pure + testable.
 */
export interface FilterSpec {
  mode?: TransportMode;
  minKm?: number;
  maxKm?: number;
  tag?: string;
  favorite?: boolean;
  weather?: WeatherKind;
}

/** Does a trip match every present criterion in the spec? */
export function matchesFilter(t: TripSummary, spec: FilterSpec): boolean {
  if (spec.mode && t.mode !== spec.mode) return false;
  if (spec.minKm != null && t.distanceM / 1000 < spec.minKm) return false;
  if (spec.maxKm != null && t.distanceM / 1000 > spec.maxKm) return false;
  if (spec.tag && !(t.tags ?? []).includes(spec.tag)) return false;
  if (spec.favorite && !t.favorite) return false;
  if (spec.weather && t.weather !== spec.weather) return false;
  return true;
}

export function applyCollection(trips: TripSummary[], spec: FilterSpec): TripSummary[] {
  return trips.filter((t) => matchesFilter(t, spec));
}

export interface CollectionStats {
  count: number;
  distanceM: number;
}

export function collectionStats(trips: TripSummary[], spec: FilterSpec): CollectionStats {
  const matched = applyCollection(trips, spec);
  return { count: matched.length, distanceM: Math.round(matched.reduce((s, t) => s + t.distanceM, 0)) };
}

/** Human-readable description of a spec. */
export function describeSpec(spec: FilterSpec): string {
  const parts: string[] = [];
  if (spec.mode) parts.push(spec.mode);
  if (spec.favorite) parts.push('favorites');
  if (spec.tag) parts.push(`#${spec.tag}`);
  if (spec.weather) parts.push(spec.weather);
  if (spec.minKm != null) parts.push(`≥${spec.minKm} km`);
  if (spec.maxKm != null) parts.push(`≤${spec.maxKm} km`);
  return parts.length ? parts.join(' · ') : 'all trips';
}

export interface PresetCollection { name: string; spec: FilterSpec; }
export function presetCollections(): PresetCollection[] {
  return [
    { name: 'Long rides', spec: { minKm: 40 } },
    { name: 'Quick ones', spec: { maxKm: 5 } },
    { name: 'Favorites', spec: { favorite: true } },
    { name: 'Bike', spec: { mode: 'bike' } },
    { name: 'Runs', spec: { mode: 'run' } },
  ];
}
