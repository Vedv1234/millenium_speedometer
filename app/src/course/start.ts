import { RoutePoint } from '../types';
import { haversineM, bearingDeg } from '../trip/geo';
import { compass16, relativeBearingDeg, turnHint } from '../live/bearing';

/**
 * Navigate-to-start guidance for a loaded course (features 1–4). Pure + testable.
 */
export function distanceToStartM(lat: number, lon: number, route: RoutePoint[]): number {
  if (route.length === 0) return 0;
  return Math.round(haversineM(lat, lon, route[0].lat, route[0].lon));
}

export function bearingToStartDeg(lat: number, lon: number, route: RoutePoint[]): number {
  if (route.length === 0) return 0;
  return Math.round(bearingDeg(lat, lon, route[0].lat, route[0].lon));
}

export function atStart(lat: number, lon: number, route: RoutePoint[], radiusM = 30): boolean {
  return route.length > 0 && distanceToStartM(lat, lon, route) <= radiusM;
}

export interface StartGuidance {
  distanceM: number;
  compass: string;
  relativeDeg: number; // relative to heading
  hint: string;
  atStart: boolean;
}

export function startGuidance(lat: number, lon: number, heading: number | null, route: RoutePoint[], radiusM = 30): StartGuidance {
  const distanceM = distanceToStartM(lat, lon, route);
  const tb = bearingToStartDeg(lat, lon, route);
  const rel = relativeBearingDeg(heading ?? 0, tb);
  return {
    distanceM,
    compass: compass16(tb),
    relativeDeg: rel,
    hint: heading == null ? compass16(tb) : turnHint(rel),
    atStart: distanceM <= radiusM,
  };
}
