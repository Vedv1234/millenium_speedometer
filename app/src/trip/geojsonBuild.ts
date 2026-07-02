import { Trip } from '../types';

/**
 * Build a GeoJSON FeatureCollection from a trip (feature 11). Pure (no native deps)
 * so it's unit-testable; the share wrapper lives in geojson.ts.
 *
 * Emits a LineString of [lon, lat, alt] coordinates plus per-trip properties, which
 * is widely consumed by mapping tools (geojson.io, Mapbox, Leaflet, QGIS…).
 */
export function tripToGeoJSON(trip: Trip): string {
  const coordinates = trip.route.map((p) =>
    p.alt != null ? [round6(p.lon), round6(p.lat), +p.alt.toFixed(1)] : [round6(p.lon), round6(p.lat)]
  );
  const features: unknown[] = [
    {
      type: 'Feature',
      properties: {
        name: trip.name ?? `Trip ${trip.startedUtc}`,
        mode: trip.mode,
        startedUtc: trip.startedUtc,
        distanceM: Math.round(trip.distanceM),
        durationMs: trip.durationMs,
        maxSpeedMps: +trip.maxSpeedMps.toFixed(2),
        avgSpeedMps: +trip.avgSpeedMps.toFixed(2),
        elevationGainM: Math.round(trip.elevationGainM),
      },
      geometry: { type: 'LineString', coordinates },
    },
  ];
  // Marked waypoints become Point features (round 43).
  for (const w of trip.waypoints ?? []) {
    features.push({
      type: 'Feature',
      properties: { kind: w.kind, note: w.note ?? '', t: w.t },
      geometry: { type: 'Point', coordinates: [round6(w.lon), round6(w.lat)] },
    });
  }
  return JSON.stringify({ type: 'FeatureCollection', features });
}

function round6(n: number): number {
  return +n.toFixed(6);
}
