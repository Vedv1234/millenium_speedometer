import { Share } from 'react-native';
import { Trip } from '../types';
import { metresToDisplay, mpsToDisplay } from './geo';

/**
 * Share a human-readable trip summary via the OS share sheet (feature 11). Uses the
 * built-in React Native Share API — no extra dependency.
 */
export function tripSummaryText(trip: Trip, units: 'kmh' | 'mph'): string {
  const d = metresToDisplay(trip.distanceM, units);
  const unit = units === 'kmh' ? 'km/h' : 'mph';
  const mins = Math.round(trip.durationMs / 60000);
  return [
    `🏁 ${trip.name ?? 'Trip'} — ${new Date(trip.startedUtc).toLocaleDateString()}`,
    `Distance: ${d.value.toFixed(1)} ${d.unit}`,
    `Duration: ${mins} min`,
    `Avg: ${mpsToDisplay(trip.avgSpeedMps, units).toFixed(0)} ${unit} · Max: ${mpsToDisplay(trip.maxSpeedMps, units).toFixed(0)} ${unit}`,
    `Mode: ${trip.mode} · Smoothness: ${trip.smoothnessScore}/100`,
    `— via Millenium Speedometer`,
  ].join('\n');
}

export async function shareTrip(trip: Trip, units: 'kmh' | 'mph'): Promise<void> {
  await Share.share({ message: tripSummaryText(trip, units) });
}
