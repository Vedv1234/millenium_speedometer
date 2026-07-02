import { haversineM } from '../trip/geo';
import type { SavedPlace } from '../storage/places';

/**
 * Pure geo-proximity helpers for saved places (features 2, 3). Testable without
 * touching AsyncStorage — they take a plain place list.
 */

/** Great-circle distance (m) from a point to a place. */
export function distanceToPlaceM(lat: number, lon: number, place: SavedPlace): number {
  return Math.round(haversineM(lat, lon, place.lat, place.lon));
}

/** True if the point is within `radiusM` of the place. */
export function withinRadius(lat: number, lon: number, place: SavedPlace, radiusM: number): boolean {
  return distanceToPlaceM(lat, lon, place) <= radiusM;
}

export interface NearestPlace {
  place: SavedPlace;
  distanceM: number;
}

/** The closest saved place to a point, or null if there are none. */
export function nearestPlace(lat: number, lon: number, places: SavedPlace[]): NearestPlace | null {
  let best: NearestPlace | null = null;
  for (const place of places) {
    const distanceM = distanceToPlaceM(lat, lon, place);
    if (!best || distanceM < best.distanceM) best = { place, distanceM };
  }
  return best;
}
