import { Trip, RoutePoint, TransportMode, MODES } from '../types';
import { haversineM } from './geo';
import { smoothnessScore } from './harshEvents';

/**
 * Parse a GPX 1.1 track into a Trip (feature 4). Regex-based (no XML dep) — robust enough
 * for our own exports and standard <trkpt> tracks from Strava/Garmin. Derives distance,
 * speeds, and elevation from the points; harsh events can't be recovered, so smoothness
 * defaults to no-events. Returns null if fewer than 2 track points are found.
 *
 * Pure (no native imports) so it can be unit-tested directly.
 */
export function parseGpx(xml: string): Trip | null {
  const pts: RoutePoint[] = [];
  const re = /<trkpt[^>]*lat="([-\d.]+)"[^>]*lon="([-\d.]+)"[^>]*>([\s\S]*?)<\/trkpt>/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(xml)) !== null) {
    const lat = parseFloat(m[1]);
    const lon = parseFloat(m[2]);
    const body = m[3];
    const ele = /<ele>([-\d.]+)<\/ele>/.exec(body);
    const time = /<time>([^<]+)<\/time>/.exec(body);
    const speed = /<speed>([-\d.]+)<\/speed>/.exec(body);
    pts.push({
      t: time ? Date.parse(time[1]) : Date.now() + pts.length * 1000,
      lat,
      lon,
      alt: ele ? parseFloat(ele[1]) : null,
      speedMps: speed ? parseFloat(speed[1]) : 0,
    });
  }
  if (pts.length < 2) return null;

  let distanceM = 0;
  let maxSpeed = 0;
  let speedSum = 0;
  let movingN = 0;
  let elevationGainM = 0;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1];
    const b = pts[i];
    const d = haversineM(a.lat, a.lon, b.lat, b.lon);
    distanceM += d;
    const dt = (b.t - a.t) / 1000;
    if (!b.speedMps && dt > 0) b.speedMps = d / dt;
    maxSpeed = Math.max(maxSpeed, b.speedMps);
    if (b.speedMps > 0.8) {
      speedSum += b.speedMps;
      movingN++;
    }
    if (a.alt != null && b.alt != null && b.alt - a.alt > 3) elevationGainM += b.alt - a.alt;
  }

  const typeMatch = /<type>([^<]+)<\/type>/.exec(xml);
  const mode = (MODES.includes(typeMatch?.[1] as TransportMode) ? typeMatch![1] : 'vehicle') as TransportMode;
  const durationMs = pts[pts.length - 1].t - pts[0].t;

  return {
    id: `imp_${pts[0].t}`,
    startedUtc: new Date(pts[0].t).toISOString(),
    endedUtc: new Date(pts[pts.length - 1].t).toISOString(),
    durationMs,
    distanceM,
    maxSpeedMps: maxSpeed,
    avgSpeedMps: movingN ? speedSum / movingN : 0,
    elevationGainM,
    mode,
    route: pts,
    harshEvents: [],
    smoothnessScore: smoothnessScore([], durationMs),
    name: 'Imported GPX',
  };
}
