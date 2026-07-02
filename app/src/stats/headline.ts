import { Trip } from '../types';
import { mpsToDisplay, metresToDisplay } from '../trip/geo';

/**
 * Punchy one-line trip summary (feature 3). Pure + testable.
 */
export function tripHeadline(trip: Trip, units: 'kmh' | 'mph'): string {
  const d = metresToDisplay(trip.distanceM, units);
  const avg = mpsToDisplay(trip.avgSpeedMps, units).toFixed(0);
  const spdUnit = units === 'kmh' ? 'km/h' : 'mph';
  const mins = Math.round(trip.durationMs / 60000);
  const time = mins >= 60 ? `${Math.floor(mins / 60)}h ${mins % 60}m` : `${mins}m`;
  const parts = [`${d.value.toFixed(1)} ${d.unit}`, `${avg} ${spdUnit} avg`, time];
  if (trip.elevationGainM >= 50) parts.push(`${Math.round(trip.elevationGainM)} m climb`);
  return parts.join(' · ');
}
