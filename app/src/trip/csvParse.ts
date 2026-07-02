import { Trip, RoutePoint } from '../types';
import { haversineM } from './geo';
import { smoothnessScore } from './harshEvents';

/**
 * Parse a CSV exported by this app (feature 8): header
 * `time_iso,lat,lon,speed_mps,altitude_m`. Pure + testable; mirrors the GPX importer so
 * round-tripping export→import works. Returns null on fewer than 2 valid rows.
 */
export function parseCsv(text: string): Trip | null {
  const lines = text.trim().split(/\r?\n/);
  if (lines.length < 3) return null;
  const pts: RoutePoint[] = [];
  for (let i = 1; i < lines.length; i++) {
    const cols = lines[i].split(',');
    if (cols.length < 4) continue;
    const t = Date.parse(cols[0]);
    const lat = parseFloat(cols[1]);
    const lon = parseFloat(cols[2]);
    const speedMps = parseFloat(cols[3]) || 0;
    const alt = cols[4] !== undefined && cols[4] !== '' ? parseFloat(cols[4]) : null;
    if (Number.isFinite(t) && Number.isFinite(lat) && Number.isFinite(lon)) {
      pts.push({ t, lat, lon, speedMps, alt: Number.isFinite(alt as number) ? (alt as number) : null });
    }
  }
  if (pts.length < 2) return null;

  let distanceM = 0;
  let maxSpeed = 0;
  let speedSum = 0;
  let movingN = 0;
  for (let i = 1; i < pts.length; i++) {
    distanceM += haversineM(pts[i - 1].lat, pts[i - 1].lon, pts[i].lat, pts[i].lon);
    maxSpeed = Math.max(maxSpeed, pts[i].speedMps);
    if (pts[i].speedMps > 0.8) {
      speedSum += pts[i].speedMps;
      movingN++;
    }
  }
  const durationMs = pts[pts.length - 1].t - pts[0].t;
  return {
    id: `csv_${pts[0].t}`,
    startedUtc: new Date(pts[0].t).toISOString(),
    endedUtc: new Date(pts[pts.length - 1].t).toISOString(),
    durationMs,
    distanceM,
    maxSpeedMps: maxSpeed,
    avgSpeedMps: movingN ? speedSum / movingN : 0,
    elevationGainM: 0,
    mode: 'vehicle',
    route: pts,
    harshEvents: [],
    smoothnessScore: smoothnessScore([], durationMs),
    name: 'Imported CSV',
  };
}
