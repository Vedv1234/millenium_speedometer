import { haversineM, bearingDeg } from './geo';

/**
 * Straight-line ("as the crow flies") ETA to a destination (feature 9). This is not
 * turn-by-turn routing — it's an honest lower-bound estimate from current position,
 * speed, and great-circle distance. Returns null when speed is too low to be meaningful.
 */
export interface EtaInfo {
  distanceM: number;
  bearingDeg: number;
  etaSeconds: number | null;
}

export function etaTo(
  lat: number,
  lon: number,
  destLat: number,
  destLon: number,
  speedMps: number
): EtaInfo {
  const distanceM = haversineM(lat, lon, destLat, destLon);
  const bearing = bearingDeg(lat, lon, destLat, destLon);
  const etaSeconds = speedMps > 0.5 ? distanceM / speedMps : null;
  return { distanceM, bearingDeg: bearing, etaSeconds };
}

export function formatEta(seconds: number | null): string {
  if (seconds == null) return '—';
  const m = Math.round(seconds / 60);
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  return `${h}h ${m % 60}m`;
}
