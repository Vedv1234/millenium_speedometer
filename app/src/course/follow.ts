import { RoutePoint } from '../types';
import { haversineM } from '../trip/geo';
import { distanceToPath, nearestVertexIndex } from '../geo/pointToPath';

/**
 * Course-following: progress, remaining distance and off-course detection (features 4–8).
 * Pure + testable.
 */

/** Prefix-sum cumulative distance (m) at each route vertex. */
export function cumulativeM(route: RoutePoint[]): number[] {
  const cum = [0];
  for (let i = 1; i < route.length; i++) cum.push(cum[i - 1] + haversineM(route[i - 1].lat, route[i - 1].lon, route[i].lat, route[i].lon));
  return cum;
}

export function courseLengthM(route: RoutePoint[]): number {
  const cum = cumulativeM(route);
  return cum.length ? cum[cum.length - 1] : 0;
}

/** How far along the course (m) the nearest point to (lat,lon) is. */
export function progressAlongM(lat: number, lon: number, route: RoutePoint[]): number {
  if (route.length < 2) return 0;
  const idx = nearestVertexIndex(lat, lon, route);
  return cumulativeM(route)[idx];
}

export function remainingDistanceM(lat: number, lon: number, route: RoutePoint[]): number {
  return Math.max(0, courseLengthM(route) - progressAlongM(lat, lon, route));
}

export function isOffCourse(lat: number, lon: number, route: RoutePoint[], toleranceM = 50): boolean {
  return distanceToPath(lat, lon, route) > toleranceM;
}

export interface CourseStatus {
  progressM: number;
  remainingM: number;
  fraction: number; // 0..1 complete
  offCourse: boolean;
  distanceToPathM: number;
}

export function courseStatus(lat: number, lon: number, route: RoutePoint[], toleranceM = 50): CourseStatus {
  const total = courseLengthM(route);
  const progressM = progressAlongM(lat, lon, route);
  const distanceToPathM = Math.round(distanceToPath(lat, lon, route));
  return {
    progressM: Math.round(progressM),
    remainingM: Math.round(Math.max(0, total - progressM)),
    fraction: total > 0 ? +Math.min(1, progressM / total).toFixed(3) : 0,
    offCourse: distanceToPathM > toleranceM,
    distanceToPathM,
  };
}
