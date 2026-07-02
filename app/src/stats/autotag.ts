import { Trip } from '../types';
import { tripHilliness } from './hilliness';
import { detectIntervals } from './intervals';

/**
 * Suggest descriptive tags for a trip from its characteristics (feature 5).
 * Pure + testable — the UI can offer these as one-tap tags.
 */
export function suggestTags(trip: Trip): string[] {
  const tags: string[] = [];
  const km = trip.distanceM / 1000;
  const hilliness = tripHilliness(trip);
  const durMin = trip.durationMs / 60000;

  if (km >= 50) tags.push('long');
  else if (km > 0 && km <= 3) tags.push('short');
  if (hilliness >= 15) tags.push('hilly');
  else if (hilliness > 0 && hilliness < 3 && trip.distanceM > 2000) tags.push('flat');
  if (trip.maxSpeedMps * 3.6 >= (trip.mode === 'vehicle' ? 110 : trip.mode === 'bike' ? 45 : 18)) tags.push('fast');
  if (durMin >= 90) tags.push('endurance');
  if (detectIntervals(trip).reps >= 3) tags.push('intervals');
  if (trip.mode === 'walk' && km <= 5) tags.push('stroll');
  if (trip.mode === 'run' || trip.mode === 'bike') {
    if (trip.smoothnessScore >= 85) tags.push('smooth');
  }
  return tags;
}
