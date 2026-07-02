import type { TripSummary } from '../storage/trips';
import { haversineM } from '../trip/geo';

/**
 * Lightweight route signatures + matching (features 1–3). Pure + testable.
 * A "route" is identified by its start/end points and total distance — enough to group
 * repeat trips of the same loop/commute without storing the full polyline.
 */
export interface RouteSignature {
  startLat: number;
  startLon: number;
  endLat: number;
  endLon: number;
  distanceM: number;
  mode: string;
}

/** Derive a signature from a trip summary, or null if endpoints are missing. */
export function routeSignature(t: TripSummary): RouteSignature | null {
  if (t.startLat == null || t.startLon == null || t.endLat == null || t.endLon == null) return null;
  return { startLat: t.startLat, startLon: t.startLon, endLat: t.endLat, endLon: t.endLon, distanceM: t.distanceM, mode: t.mode };
}

export interface MatchOpts {
  radiusM: number;
  distTolFrac: number;
}

/** Two signatures match if both endpoints are within radius and distance within tolerance. */
export function signatureMatch(a: RouteSignature, b: RouteSignature, opts: MatchOpts): boolean {
  if (a.mode !== b.mode) return false;
  const startClose = haversineM(a.startLat, a.startLon, b.startLat, b.startLon) <= opts.radiusM;
  const endClose = haversineM(a.endLat, a.endLon, b.endLat, b.endLon) <= opts.radiusM;
  if (!startClose || !endClose) return false;
  const maxD = Math.max(a.distanceM, b.distanceM, 1);
  return Math.abs(a.distanceM - b.distanceM) / maxD <= opts.distTolFrac;
}

/** Does a trip summary follow the given route signature? */
export function tripMatchesRoute(t: TripSummary, route: RouteSignature, opts: MatchOpts): boolean {
  const sig = routeSignature(t);
  return sig ? signatureMatch(sig, route, opts) : false;
}

/** All trip summaries that follow a route. */
export function findRouteAttempts(trips: TripSummary[], route: RouteSignature, opts: MatchOpts): TripSummary[] {
  return trips.filter((t) => tripMatchesRoute(t, route, opts));
}
