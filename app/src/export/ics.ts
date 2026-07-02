import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import type { TripSummary } from '../storage/trips';
import { tripsToIcs } from './icsBuild';

/** Write trips to an .ics file and open the share sheet (feature 2). */
export async function exportTripsIcs(trips: TripSummary[], units: 'kmh' | 'mph'): Promise<void> {
  const ics = tripsToIcs(trips, units);
  const uri = `${FileSystem.cacheDirectory}trips.ics`;
  await FileSystem.writeAsStringAsync(uri, ics);
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(uri, { mimeType: 'text/calendar', dialogTitle: 'Export trips to calendar' });
  }
}
