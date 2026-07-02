import { parseGpx } from '../src/trip/gpxParse';

const GPX = `<?xml version="1.0"?>
<gpx version="1.1"><trk><type>vehicle</type><trkseg>
  <trkpt lat="51.500000" lon="-0.100000"><ele>10.0</ele><time>2026-01-01T00:00:00.000Z</time></trkpt>
  <trkpt lat="51.501000" lon="-0.100000"><ele>20.0</ele><time>2026-01-01T00:00:10.000Z</time></trkpt>
  <trkpt lat="51.502000" lon="-0.100000"><ele>20.0</ele><time>2026-01-01T00:00:20.000Z</time></trkpt>
</trkseg></trk></gpx>`;

describe('parseGpx', () => {
  it('parses points, distance, mode and elevation gain', () => {
    const trip = parseGpx(GPX);
    expect(trip).not.toBeNull();
    expect(trip!.route).toHaveLength(3);
    expect(trip!.mode).toBe('vehicle');
    // ~111m per 0.001 deg latitude, two segments -> ~222m
    expect(trip!.distanceM).toBeGreaterThan(180);
    expect(trip!.distanceM).toBeLessThan(260);
    // climbed 10m on the first segment (threshold >3m), flat after
    expect(trip!.elevationGainM).toBeCloseTo(10, 0);
    // speed derived from ~111m in 10s ≈ 11 m/s
    expect(trip!.maxSpeedMps).toBeGreaterThan(8);
  });

  it('returns null for a track with too few points', () => {
    expect(parseGpx('<gpx></gpx>')).toBeNull();
  });
});
