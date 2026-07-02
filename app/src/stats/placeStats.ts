import type { TripSummary } from '../storage/trips';
import type { SavedPlace } from '../storage/places';
import { nearestPlace } from '../places/proximity';

/**
 * Place- and commute-oriented trip analytics (features 5–8). All pure + testable.
 */

/** Which saved place (within radius) each end of a trip is at, or null. */
export function tripEndpoints(
  trip: TripSummary,
  places: SavedPlace[],
  radiusM: number
): { from: string | null; to: string | null } {
  const at = (lat?: number, lon?: number): string | null => {
    if (lat == null || lon == null) return null;
    const n = nearestPlace(lat, lon, places);
    return n && n.distanceM <= radiusM ? n.place.name : null;
  };
  return { from: at(trip.startLat, trip.startLon), to: at(trip.endLat, trip.endLon) };
}

export interface PlaceVisits {
  name: string;
  starts: number;
  ends: number;
  total: number;
}

/** How many trips start/end at each saved place. */
export function visitsByPlace(trips: TripSummary[], places: SavedPlace[], radiusM: number): PlaceVisits[] {
  const map = new Map<string, PlaceVisits>(places.map((p) => [p.name, { name: p.name, starts: 0, ends: 0, total: 0 }]));
  for (const t of trips) {
    const { from, to } = tripEndpoints(t, places, radiusM);
    if (from && map.has(from)) { const v = map.get(from)!; v.starts++; v.total++; }
    if (to && map.has(to)) { const v = map.get(to)!; v.ends++; v.total++; }
  }
  return [...map.values()].filter((v) => v.total > 0).sort((a, b) => b.total - a.total);
}

/** The saved place involved in the most trips, or null. */
export function mostVisitedPlace(trips: TripSummary[], places: SavedPlace[], radiusM: number): PlaceVisits | null {
  const v = visitsByPlace(trips, places, radiusM);
  return v.length ? v[0] : null;
}

export interface CommuteSummary {
  count: number; // trips between two distinct known places
  topRoute: string | null; // e.g. "Home → Work"
}

/** Detect commutes: trips whose two endpoints are both (distinct) saved places. */
export function detectCommutes(trips: TripSummary[], places: SavedPlace[], radiusM: number): CommuteSummary {
  const routes = new Map<string, number>();
  let count = 0;
  for (const t of trips) {
    const { from, to } = tripEndpoints(t, places, radiusM);
    if (from && to && from !== to) {
      count++;
      // treat A→B and B→A as the same commute corridor
      const key = [from, to].sort().join(' ↔ ');
      routes.set(key, (routes.get(key) ?? 0) + 1);
    }
  }
  let topRoute: string | null = null;
  let max = 0;
  for (const [k, v] of routes) if (v > max) { max = v; topRoute = k; }
  return { count, topRoute };
}
