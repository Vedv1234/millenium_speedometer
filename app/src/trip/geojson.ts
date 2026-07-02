import * as FileSystem from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Trip } from '../types';
import { tripToGeoJSON } from './geojsonBuild';

/** Write the trip as .geojson and open the share sheet (feature 11). */
export async function exportTripGeoJSON(trip: Trip): Promise<void> {
  const json = tripToGeoJSON(trip);
  const safe = trip.startedUtc.replace(/[:.]/g, '-');
  const uri = `${FileSystem.cacheDirectory}trip-${safe}.geojson`;
  await FileSystem.writeAsStringAsync(uri, json);
  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(uri, { mimeType: 'application/geo+json', dialogTitle: 'Export trip GeoJSON' });
  }
}
