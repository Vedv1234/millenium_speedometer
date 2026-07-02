import type { TripSummary } from '../storage/trips';

/**
 * Plain-text weekly summary (feature 12). Pure + testable — a shareable recap of the
 * last 7 days of activity.
 */
export function weeklySummaryText(trips: TripSummary[], units: 'kmh' | 'mph' = 'kmh', now = Date.now()): string {
  const cutoff = now - 7 * 86400000;
  const week = trips.filter((t) => {
    const d = new Date(t.startedUtc).getTime();
    return !isNaN(d) && d >= cutoff;
  });
  const toDist = (m: number) => (units === 'kmh' ? m / 1000 : m / 1609.344);
  const unit = units === 'kmh' ? 'km' : 'mi';
  const toSpeed = (mps: number) => (units === 'kmh' ? mps * 3.6 : mps * 2.237);
  const spdUnit = units === 'kmh' ? 'km/h' : 'mph';

  if (week.length === 0) return 'No trips in the last 7 days. Time to get moving! 🚶';

  const totalM = week.reduce((a, b) => a + b.distanceM, 0);
  const totalMs = week.reduce((a, b) => a + b.durationMs, 0);
  const topSpeed = Math.max(...week.map((t) => t.maxSpeedMps));
  const climb = week.reduce((a, b) => a + b.elevationGainM, 0);
  const activeDays = new Set(week.map((t) => new Date(t.startedUtc).toDateString())).size;
  const hours = Math.floor(totalMs / 3600000);
  const mins = Math.round((totalMs % 3600000) / 60000);

  return [
    '📊 Your week in motion',
    `• ${week.length} trip${week.length === 1 ? '' : 's'} over ${activeDays} active day${activeDays === 1 ? '' : 's'}`,
    `• ${toDist(totalM).toFixed(1)} ${unit} total`,
    `• ${hours}h ${mins}m moving`,
    `• ${climb.toFixed(0)} m climbed`,
    `• Top speed ${toSpeed(topSpeed).toFixed(0)} ${spdUnit}`,
  ].join('\n');
}
