import type { TripSummary } from '../storage/trips';

/**
 * Build a shareable lifetime-stats text card (feature 9). Pure (no native deps) so it's
 * unit-testable; the actual Share.share() call lives in the screen.
 */
export function statsShareText(trips: TripSummary[], units: 'kmh' | 'mph' = 'kmh'): string {
  if (trips.length === 0) return 'No trips logged yet — time to get moving! 🚀';
  const toDist = (m: number) => (units === 'kmh' ? m / 1000 : m / 1609.344);
  const unit = units === 'kmh' ? 'km' : 'mi';
  const toSpeed = (mps: number) => (units === 'kmh' ? mps * 3.6 : mps * 2.236936);
  const spdUnit = units === 'kmh' ? 'km/h' : 'mph';

  const totalM = trips.reduce((s, t) => s + t.distanceM, 0);
  const totalMs = trips.reduce((s, t) => s + t.durationMs, 0);
  const climb = trips.reduce((s, t) => s + t.elevationGainM, 0);
  const top = Math.max(...trips.map((t) => t.maxSpeedMps));
  const hours = Math.round(totalMs / 3600000);

  return [
    '🏁 My Millenium Speedometer stats',
    `• ${trips.length} trips`,
    `• ${toDist(totalM).toFixed(0)} ${unit} total`,
    `• ${hours} h moving`,
    `• ${Math.round(climb).toLocaleString()} m climbed`,
    `• Top speed ${toSpeed(top).toFixed(0)} ${spdUnit}`,
  ].join('\n');
}
