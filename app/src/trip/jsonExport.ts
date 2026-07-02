import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Trip } from '../types';
import { tripToJson } from './jsonExportBuild';

/** Write a single trip as .json and open the share sheet (feature 4). */
export async function exportTripJson(trip: Trip): Promise<void> {
  const json = tripToJson(trip);
  const safe = trip.startedUtc.replace(/[:.]/g, '-');
  const uri = `${FileSystem.cacheDirectory}trip-${safe}.json`;
  await FileSystem.writeAsStringAsync(uri, json);
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(uri, { mimeType: 'application/json', dialogTitle: 'Export trip JSON' });
  }
}
