import { RoutePoint } from '../types';

/**
 * Encoded polylines + map links (features 1–8). Pure + testable.
 * Implements Google's polyline algorithm (precision 1e-5), widely accepted by mapping
 * tools, plus standards-based map URLs that need no API key.
 */
function encodeSigned(v: number): string {
  let sgn = v << 1;
  if (v < 0) sgn = ~sgn;
  let out = '';
  while (sgn >= 0x20) {
    out += String.fromCharCode((0x20 | (sgn & 0x1f)) + 63);
    sgn >>= 5;
  }
  out += String.fromCharCode(sgn + 63);
  return out;
}

/** Encode lat/lon pairs into a Google polyline string. */
export function encodePolyline(points: { lat: number; lon: number }[]): string {
  let lastLat = 0, lastLon = 0, out = '';
  for (const p of points) {
    const lat = Math.round(p.lat * 1e5);
    const lon = Math.round(p.lon * 1e5);
    out += encodeSigned(lat - lastLat) + encodeSigned(lon - lastLon);
    lastLat = lat;
    lastLon = lon;
  }
  return out;
}

/** Decode a Google polyline string back into lat/lon pairs. */
export function decodePolyline(str: string): { lat: number; lon: number }[] {
  const out: { lat: number; lon: number }[] = [];
  let i = 0, lat = 0, lon = 0;
  while (i < str.length) {
    let shift = 0, result = 0, b: number;
    do { b = str.charCodeAt(i++) - 63; result |= (b & 0x1f) << shift; shift += 5; } while (b >= 0x20);
    lat += result & 1 ? ~(result >> 1) : result >> 1;
    shift = 0; result = 0;
    do { b = str.charCodeAt(i++) - 63; result |= (b & 0x1f) << shift; shift += 5; } while (b >= 0x20);
    lon += result & 1 ? ~(result >> 1) : result >> 1;
    out.push({ lat: +(lat / 1e5).toFixed(5), lon: +(lon / 1e5).toFixed(5) });
  }
  return out;
}

export interface BBox { minLat: number; minLon: number; maxLat: number; maxLon: number; }

export function routeBoundingBox(route: RoutePoint[]): BBox | null {
  if (route.length === 0) return null;
  let minLat = Infinity, minLon = Infinity, maxLat = -Infinity, maxLon = -Infinity;
  for (const p of route) {
    minLat = Math.min(minLat, p.lat); maxLat = Math.max(maxLat, p.lat);
    minLon = Math.min(minLon, p.lon); maxLon = Math.max(maxLon, p.lon);
  }
  return { minLat, minLon, maxLat, maxLon };
}

export function boundingBoxCenter(b: BBox): { lat: number; lon: number } {
  return { lat: +((b.minLat + b.maxLat) / 2).toFixed(6), lon: +((b.minLon + b.maxLon) / 2).toFixed(6) };
}

/** RFC 5870 geo: URI for a point (opens the device's default maps app). */
export function geoUri(lat: number, lon: number): string {
  return `geo:${lat.toFixed(6)},${lon.toFixed(6)}`;
}

/** OpenStreetMap link centered on the route's bounding box (no API key needed). */
export function osmUrlForRoute(route: RoutePoint[]): string | null {
  const b = routeBoundingBox(route);
  if (!b) return null;
  const c = boundingBoxCenter(b);
  return `https://www.openstreetmap.org/?mlat=${c.lat}&mlon=${c.lon}#map=14/${c.lat}/${c.lon}`;
}

export type MapProvider = 'osm' | 'google' | 'apple';

/** A maps URL for the route's start→end, by provider. */
export function mapUrlForProvider(provider: MapProvider, route: RoutePoint[]): string | null {
  if (route.length === 0) return null;
  const a = route[0];
  const b = route[route.length - 1];
  if (provider === 'google') return `https://www.google.com/maps/dir/?api=1&origin=${a.lat},${a.lon}&destination=${b.lat},${b.lon}`;
  if (provider === 'apple') return `https://maps.apple.com/?saddr=${a.lat},${a.lon}&daddr=${b.lat},${b.lon}`;
  return osmUrlForRoute(route);
}
