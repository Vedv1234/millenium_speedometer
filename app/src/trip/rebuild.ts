import { RoutePoint, Trip, TransportMode } from '../types';
import { haversineM } from './geo';
import { smoothnessScore } from './harshEvents';

/** Recompute distance/speed/elevation/duration aggregates from a route. Pure + testable. */
export function aggregatesFromRoute(route: RoutePoint[]) {
  let distanceM = 0;
  let maxSpeedMps = 0;
  let speedSum = 0;
  let movingN = 0;
  let elevationGainM = 0;
  for (let i = 1; i < route.length; i++) {
    const a = route[i - 1];
    const b = route[i];
    distanceM += haversineM(a.lat, a.lon, b.lat, b.lon);
    maxSpeedMps = Math.max(maxSpeedMps, b.speedMps);
    if (b.speedMps > 0.8) {
      speedSum += b.speedMps;
      movingN++;
    }
    if (a.alt != null && b.alt != null && b.alt - a.alt > 3) elevationGainM += b.alt - a.alt;
  }
  const durationMs = route.length ? route[route.length - 1].t - route[0].t : 0;
  return { distanceM, maxSpeedMps, avgSpeedMps: movingN ? speedSum / movingN : 0, elevationGainM, durationMs };
}

/** Build a Trip from a route, inheriting mode/harsh from a base trip. */
export function tripFromRoute(route: RoutePoint[], base: Partial<Trip>, idSuffix: string): Trip {
  const agg = aggregatesFromRoute(route);
  const harshEvents = (base.harshEvents ?? []).filter((e) => e.t >= route[0]?.t && e.t <= route[route.length - 1]?.t);
  return {
    id: `${base.id ?? 't'}_${idSuffix}`,
    startedUtc: new Date(route[0]?.t ?? Date.now()).toISOString(),
    endedUtc: new Date(route[route.length - 1]?.t ?? Date.now()).toISOString(),
    durationMs: agg.durationMs,
    distanceM: agg.distanceM,
    maxSpeedMps: agg.maxSpeedMps,
    avgSpeedMps: agg.avgSpeedMps,
    elevationGainM: agg.elevationGainM,
    mode: (base.mode as TransportMode) ?? 'vehicle',
    route,
    harshEvents,
    smoothnessScore: smoothnessScore(harshEvents, agg.durationMs),
  };
}
