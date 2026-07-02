import { encodePolyline, decodePolyline, routeBoundingBox, boundingBoxCenter, geoUri, osmUrlForRoute, mapUrlForProvider } from '../src/geo/encode';
import type { RoutePoint } from '../src/types';

const pt = (lat: number, lon: number): RoutePoint => ({ t: 0, lat, lon, speedMps: 0, alt: null });

describe('polyline encoding', () => {
  it('matches the canonical Google example', () => {
    const points = [{ lat: 38.5, lon: -120.2 }, { lat: 40.7, lon: -120.95 }, { lat: 43.252, lon: -126.453 }];
    expect(encodePolyline(points)).toBe('_p~iF~ps|U_ulLnnqC_mqNvxq`@');
  });
  it('round-trips through decode', () => {
    const points = [{ lat: 51.50735, lon: -0.12776 }, { lat: 51.5099, lon: -0.118 }, { lat: 51.5135, lon: -0.0987 }];
    const back = decodePolyline(encodePolyline(points));
    expect(back).toHaveLength(3);
    back.forEach((p, i) => {
      expect(p.lat).toBeCloseTo(points[i].lat, 4);
      expect(p.lon).toBeCloseTo(points[i].lon, 4);
    });
  });
});

describe('bounding box', () => {
  const route = [pt(51.5, -0.13), pt(51.52, -0.10), pt(51.51, -0.12)];
  it('computes min/max and center', () => {
    const b = routeBoundingBox(route)!;
    expect(b.minLat).toBe(51.5);
    expect(b.maxLat).toBe(51.52);
    expect(b.maxLon).toBe(-0.10);
    const c = boundingBoxCenter(b);
    expect(c.lat).toBeCloseTo(51.51, 2);
    expect(routeBoundingBox([])).toBeNull();
  });
});

describe('map links', () => {
  const route = [pt(51.5, -0.13), pt(51.52, -0.10)];
  it('geo URI, OSM, and provider URLs', () => {
    expect(geoUri(51.5, -0.13)).toBe('geo:51.500000,-0.130000');
    expect(osmUrlForRoute(route)).toContain('openstreetmap.org');
    expect(mapUrlForProvider('google', route)).toContain('google.com/maps/dir');
    expect(mapUrlForProvider('apple', route)).toContain('maps.apple.com');
    expect(mapUrlForProvider('osm', route)).toContain('openstreetmap.org');
    expect(mapUrlForProvider('google', [])).toBeNull();
  });
});
